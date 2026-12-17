import jsQR from 'jsqr';
import {
  ParsedUpiUri,
  CommunityReport,
  ReputationSummary,
  ReputationCategory,
} from '../types';

/**
 * Normalizes a UPI ID (lowercase, trimmed).
 */
export function normalizeUpiId(raw: string): string {
  if (!raw) return '';
  return raw.trim().toLowerCase();
}

/**
 * Validates basic UPI ID format (e.g. name@bank, phone@ybl, merchant@paytm).
 */
export function isValidUpiFormat(id: string): boolean {
  const normalized = normalizeUpiId(id);
  // Must have an '@' with characters before and after, standard UPI regex
  return /^[\w.\-_+]+@[\w.\-_]+$/.test(normalized);
}

/**
 * Parses a scanned QR string or raw input string into UPI fields.
 * Supports standard 'upi://pay?...' URIs as well as bare UPI IDs.
 */
export function parseUpiUri(rawInput: string): ParsedUpiUri {
  const trimmed = rawInput.trim();

  // Case 1: Standard upi://pay URI
  if (trimmed.toLowerCase().startsWith('upi://pay') || trimmed.includes('pa=')) {
    try {
      const urlString = trimmed.startsWith('upi://')
        ? trimmed.replace(/^upi:\/\//i, 'https://dummy.com/')
        : `https://dummy.com/?${trimmed}`;
      const url = new URL(urlString);
      const params = url.searchParams;

      const pa = params.get('pa') || '';
      const pn = params.get('pn') || undefined;
      const amStr = params.get('am') || undefined;
      const cu = params.get('cu') || 'INR';
      const tn = params.get('tn') || undefined;
      const mc = params.get('mc') || undefined;

      const normalizedUpi = normalizeUpiId(pa);
      const amount = amStr ? parseFloat(amStr) : undefined;

      return {
        raw: trimmed,
        isValidUpi: isValidUpiFormat(normalizedUpi),
        upiId: normalizedUpi,
        payeeName: pn ? decodeURIComponent(pn.replace(/\+/g, ' ')) : undefined,
        amount: !isNaN(amount || NaN) && amount! > 0 ? amount : undefined,
        currency: cu,
        transactionNote: tn ? decodeURIComponent(tn.replace(/\+/g, ' ')) : undefined,
        merchantCode: mc,
      };
    } catch {
      // Fallback manual regex match
      const paMatch = trimmed.match(/[?&]pa=([^&]+)/i);
      const pnMatch = trimmed.match(/[?&]pn=([^&]+)/i);
      const amMatch = trimmed.match(/[?&]am=([^&]+)/i);

      const upiId = paMatch ? normalizeUpiId(decodeURIComponent(paMatch[1])) : '';
      const payeeName = pnMatch ? decodeURIComponent(pnMatch[1].replace(/\+/g, ' ')) : undefined;
      const amount = amMatch ? parseFloat(amMatch[1]) : undefined;

      return {
        raw: trimmed,
        isValidUpi: isValidUpiFormat(upiId),
        upiId,
        payeeName,
        amount: !isNaN(amount || NaN) && amount! > 0 ? amount : undefined,
      };
    }
  }

  // Case 2: Bare UPI ID entered directly (e.g. quick.mart@icici)
  if (isValidUpiFormat(trimmed)) {
    return {
      raw: trimmed,
      isValidUpi: true,
      upiId: normalizeUpiId(trimmed),
    };
  }

  // Non-UPI QR code or invalid content
  return {
    raw: trimmed,
    isValidUpi: false,
    upiId: '',
  };
}

/**
 * Calculates UPI reputation using community reports and moderation status.
 */
export function calculateUpiReputation(
  upiId: string,
  reports: CommunityReport[],
  isFlaggedByAdmin = false
): ReputationSummary {
  const normalizedId = normalizeUpiId(upiId);

  // Filter to active reports for this UPI ID (exclude withdrawn reports & rejected reports)
  const upiReports = reports.filter(
    r => normalizeUpiId(r.upiId) === normalizedId && !r.isWithdrawn
  );

  const totalReports = upiReports.length;

  // Count by category among non-rejected reports
  const activeReports = upiReports.filter(r => r.status !== 'rejected');
  const activeCount = activeReports.length;

  let suspiciousCount = 0;
  let spamCount = 0;
  let genuineCount = 0;
  let notSureCount = 0;

  const reasonFrequency: Record<string, number> = {};
  const recentReportDates: string[] = [];

  // Group by distinct reporter to prevent duplicate weight from same account
  const distinctReporters = new Set<string>();

  for (const r of activeReports) {
    if (r.category === 'suspicious') suspiciousCount++;
    else if (r.category === 'spam') spamCount++;
    else if (r.category === 'genuine') genuineCount++;
    else if (r.category === 'not_sure') notSureCount++;

    distinctReporters.add(r.userId);

    // Track reasons
    if (r.reasonTags && Array.isArray(r.reasonTags)) {
      for (const tag of r.reasonTags) {
        reasonFrequency[tag] = (reasonFrequency[tag] || 0) + 1;
      }
    }

    if (r.timestamp) {
      recentReportDates.push(r.timestamp.slice(0, 10));
    }
  }

  // Top reasons
  const topReasons = Object.entries(reasonFrequency)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 3)
    .map(([tag]) => tag);

  // Unique recent dates (up to 3)
  const uniqueDates = Array.from(new Set(recentReportDates)).slice(0, 3);

  // Check for pending moderation
  const hasPendingModeration = upiReports.some(r => r.status === 'pending_review');

  // Classification Algorithm strictly following Section 5:
  let category: ReputationCategory = 'NO_REPORTS_FOUND';
  let safetyRecommendation = '';

  if (activeCount === 0) {
    category = 'NO_REPORTS_FOUND';
    safetyRecommendation =
      'No community reports are available for this UPI ID yet. This does not guarantee that it is safe.';
  } else if (isFlaggedByAdmin || (suspiciousCount >= 3 && distinctReporters.size >= 2)) {
    // Multiple credible and independently submitted suspicious reports
    category = 'HIGH_COMMUNITY_CONCERN';
    safetyRecommendation = `Community-reported suspicious activity: This recipient has ${suspiciousCount} suspicious reports, ${spamCount} spam reports, and ${genuineCount} genuine reports submitted by independent users. CashMind does not classify any recipient as fraudulent solely based on community reports. Exercise caution and independently verify the recipient before transferring money.`;
  } else if (suspiciousCount > 0 && genuineCount > 0) {
    // Both genuine and suspicious reports exist
    category = 'MIXED_REPORTS';
    safetyRecommendation = `Community-reported suspicious activity: Mixed community reports (${suspiciousCount} suspicious, ${spamCount} spam, ${genuineCount} genuine). This indicates community-reported concerns alongside genuine transactions. Verify recipient identity before proceeding.`;
  } else if (suspiciousCount >= 1 || spamCount >= 3) {
    // A limited number of suspicious reports
    category = 'SOME_COMMUNITY_CONCERN';
    safetyRecommendation = `Community-reported suspicious activity: A limited number of community reports (${suspiciousCount} suspicious, ${spamCount} spam, ${genuineCount} genuine) have been logged. Confirm recipient identity before sending funds.`;
  } else if (genuineCount >= 2 && suspiciousCount === 0 && spamCount === 0) {
    // Mostly genuine
    category = 'MIXED_REPORTS'; // Keep within official category schema
    safetyRecommendation = `Community feedback: ${genuineCount} genuine reports on record with zero reported issues. Please remain mindful as community reports are informative, not an official bank guarantee.`;
  } else {
    // Not enough reliable info (e.g. only 1 'not sure' report or 1 spam report)
    category = 'INSUFFICIENT_INFORMATION';
    safetyRecommendation =
      'Insufficient community data: Not enough reliable information is available to assess this UPI ID. Verify the recipient independently.';
  }

  return {
    upiId: normalizedId,
    category,
    totalReports,
    suspiciousCount,
    spamCount,
    genuineCount,
    notSureCount,
    activeCount,
    recentReportDates: uniqueDates,
    topReasons,
    safetyRecommendation,
    hasPendingModeration,
  };
}

export interface QrDecodeResult {
  success: boolean;
  data?: string;
  error?: string;
}

/**
 * Decodes a QR code from an HTML File (image).
 * Validates PNG, JPG, JPEG formats, handles large camera resolutions with multi-scale attempts,
 * and uses jsQR with both normal and inverted attempts.
 */
export async function decodeQrFromImageFile(file: File): Promise<QrDecodeResult> {
  // 1. Validate file format
  const validMimes = ['image/png', 'image/jpeg', 'image/jpg'];
  const ext = file.name.split('.').pop()?.toLowerCase() || '';
  const validExts = ['png', 'jpg', 'jpeg'];

  if (!validMimes.includes(file.type) && !validExts.includes(ext)) {
    return {
      success: false,
      error: `Unsupported file type (${file.type || ext}). Please upload a valid PNG, JPG, or JPEG image.`,
    };
  }

  // Max 20MB check
  if (file.size > 20 * 1024 * 1024) {
    return {
      success: false,
      error: 'File size exceeds 20MB. Please choose a smaller image file.',
    };
  }

  return new Promise((resolve) => {
    const reader = new FileReader();
    reader.onload = (e) => {
      const img = new Image();
      img.onload = () => {
        const tryDecode = (w: number, h: number): string | null => {
          try {
            const canvas = document.createElement('canvas');
            canvas.width = w;
            canvas.height = h;
            const ctx = canvas.getContext('2d', { willReadFrequently: true });
            if (!ctx) return null;
            ctx.drawImage(img, 0, 0, w, h);
            const imageData = ctx.getImageData(0, 0, w, h);
            const code = jsQR(imageData.data, imageData.width, imageData.height, {
              inversionAttempts: 'attemptBoth',
            });
            return code?.data || null;
          } catch {
            return null;
          }
        };

        // Attempt 1: Native dimensions
        let decoded = tryDecode(img.width, img.height);

        // Attempt 2: If large image (e.g. mobile photo > 1200px), downscale to 1000px
        if (!decoded && (img.width > 1200 || img.height > 1200)) {
          const maxDim = 1000;
          const scale = Math.min(maxDim / img.width, maxDim / img.height);
          decoded = tryDecode(Math.round(img.width * scale), Math.round(img.height * scale));
        }

        // Attempt 3: If still not found, try 600px scale
        if (!decoded && (img.width > 600 || img.height > 600)) {
          const maxDim = 600;
          const scale = Math.min(maxDim / img.width, maxDim / img.height);
          decoded = tryDecode(Math.round(img.width * scale), Math.round(img.height * scale));
        }

        // Attempt 4: If small or high contrast variation
        if (!decoded && img.width > 300) {
          const maxDim = 350;
          const scale = Math.min(maxDim / img.width, maxDim / img.height);
          decoded = tryDecode(Math.round(img.width * scale), Math.round(img.height * scale));
        }

        if (decoded) {
          resolve({ success: true, data: decoded });
        } else {
          resolve({
            success: false,
            error: 'No QR code was detected in this image. Please make sure the QR code is clearly visible, focused, and uncropped.',
          });
        }
      };

      img.onerror = () => {
        resolve({
          success: false,
          error: 'Failed to process image. The file may be corrupted or in an unreadable format.',
        });
      };

      img.src = e.target?.result as string;
    };

    reader.onerror = () => {
      resolve({
        success: false,
        error: 'Unable to read the chosen file. Please try again.',
      });
    };

    reader.readAsDataURL(file);
  });
}
