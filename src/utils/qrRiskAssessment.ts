import {
  ParsedUpiUri,
  QrFormatValidationResult,
  QrFormatCheck,
  QrRiskAssessment,
  QrRiskIndicator,
  ConfigurableRiskRule,
} from '../types';

export const DEFAULT_RISK_RULES: ConfigurableRiskRule[] = [
  {
    id: 'rule_deceptive_keywords',
    name: 'Deceptive / Scam Keywords Detection',
    description: 'Flags high-risk words like lottery, cashback, prize, refund, kyc, urgent, or winner in payee name, UPI ID, or note.',
    severity: 'high',
    isEnabled: true,
  },
  {
    id: 'rule_embedded_external_url',
    name: 'Embedded External URL / Phishing Link',
    description: 'Flags URLs or shortened links embedded in transaction notes or query parameters.',
    severity: 'high',
    isEnabled: true,
  },
  {
    id: 'rule_missing_payee_name',
    name: 'Missing Payee Identity Metadata',
    description: 'Flags QR codes that omit the payee name (pn parameter), obscuring recipient identity.',
    severity: 'medium',
    isEnabled: true,
  },
  {
    id: 'rule_locked_unverified_amount',
    name: 'Locked High Amount Without Merchant Code',
    description: 'Flags fixed pre-filled amounts (e.g. ₹299, ₹499, ₹999 or >₹5,000) lacking an official merchant category code (mc).',
    severity: 'medium',
    isEnabled: true,
  },
  {
    id: 'rule_numeric_obfuscation',
    name: 'Obfuscated / High-Digit Handle',
    description: 'Flags UPI IDs with excessive numeric strings or random characters resembling throwaway burner accounts.',
    severity: 'medium',
    isEnabled: true,
  },
  {
    id: 'rule_bare_handle_unformatted',
    name: 'Bare UPI Address (Non-Standard QR Protocol)',
    description: 'Flags raw text UPI addresses not encapsulated in the standard upi://pay protocol specification.',
    severity: 'low',
    isEnabled: true,
  },
];

const DECEPTIVE_KEYWORDS = [
  'lottery',
  'prize',
  'cashback',
  'reward',
  'winner',
  'free',
  'urgent',
  'kyc',
  'refund',
  'claim',
  'helpline',
  'bonus',
  'lucky',
  'double',
  'overdue',
  'tax',
  'airdrop',
];

/**
 * Validates the technical structure and protocol conformance of a scanned UPI QR code.
 */
export function validateQrFormat(parsed: ParsedUpiUri): QrFormatValidationResult {
  const checks: QrFormatCheck[] = [];
  const raw = parsed.raw.trim();

  // 1. Protocol Scheme Check
  const isStandardUri = raw.toLowerCase().startsWith('upi://pay');
  const isBareUpi = !isStandardUri && parsed.isValidUpi;

  checks.push({
    label: 'Protocol Scheme',
    parameter: 'URI Scheme',
    value: isStandardUri ? 'upi://pay (Standard NPCI Protocol)' : isBareUpi ? 'Bare UPI Address (Raw Text)' : 'Non-Standard / Malformed',
    status: isStandardUri ? 'valid' : isBareUpi ? 'warning' : 'warning',
    note: isStandardUri
      ? 'Conforms to official NPCI UPI QR code specifications.'
      : isBareUpi
      ? 'Bare UPI handle without official QR payment wrapper.'
      : 'Unrecognized URI scheme.',
  });

  // 2. Payee Address (pa parameter)
  checks.push({
    label: 'Payee VPA (pa)',
    parameter: 'pa',
    value: parsed.upiId || 'Missing',
    status: parsed.isValidUpi ? 'valid' : 'warning',
    note: parsed.isValidUpi
      ? 'Valid VPA structure with registered username and PSP domain.'
      : 'Invalid or missing UPI Virtual Payment Address.',
  });

  // 3. Payee Name (pn parameter)
  checks.push({
    label: 'Payee Name (pn)',
    parameter: 'pn',
    value: parsed.payeeName || 'Not Provided',
    status: parsed.payeeName ? 'valid' : 'warning',
    note: parsed.payeeName
      ? 'Payee display name is declared in QR metadata.'
      : 'QR code does not declare a payee name; recipient identity is obscured.',
  });

  // 4. Amount Specification (am parameter)
  checks.push({
    label: 'Requested Amount (am)',
    parameter: 'am',
    value: parsed.amount ? `₹${parsed.amount.toLocaleString('en-IN')}` : 'Open (Payer enters amount)',
    status: 'neutral',
    note: parsed.amount
      ? 'Pre-filled fixed amount locked in QR.'
      : 'Open amount — the payer specifies how much to transfer.',
  });

  // 5. Currency (cu parameter)
  checks.push({
    label: 'Currency Code (cu)',
    parameter: 'cu',
    value: parsed.currency || 'INR (Default)',
    status: (parsed.currency || 'INR').toUpperCase() === 'INR' ? 'valid' : 'warning',
    note: 'Standard Indian Rupee (INR) denomination.',
  });

  // 6. Merchant Code (mc parameter)
  checks.push({
    label: 'Merchant Category (mc)',
    parameter: 'mc',
    value: parsed.merchantCode || 'Unspecified (P2P / Unverified Merchant)',
    status: parsed.merchantCode ? 'valid' : 'neutral',
    note: parsed.merchantCode
      ? `Registered NPCI MCC: ${parsed.merchantCode}`
      : 'No Merchant Category Code declared. May be a personal P2P account or informal vendor.',
  });

  // 7. Transaction Note (tn parameter)
  if (parsed.transactionNote) {
    checks.push({
      label: 'Transaction Note (tn)',
      parameter: 'tn',
      value: parsed.transactionNote,
      status: 'neutral',
      note: 'Pre-filled reference memo in QR code.',
    });
  }

  const isValid = parsed.isValidUpi && checks.every(c => c.status !== 'warning' || c.parameter === 'pn' || c.parameter === 'URI Scheme');
  const scheme = isStandardUri ? 'upi_uri' : isBareUpi ? 'bare_upi' : 'invalid';

  return {
    isValid,
    scheme,
    checks,
    summary: isStandardUri
      ? 'QR code adheres to standard NPCI UPI protocol format specifications.'
      : isBareUpi
      ? 'Direct UPI handle recognized without official merchant parameters.'
      : 'Non-standard UPI QR format.',
  };
}

/**
 * Performs preliminary risk assessment using QR metadata and configurable warning rules.
 * Detects suspicious indicators even when community reports are zero.
 */
export function assessQrRisk(
  parsed: ParsedUpiUri,
  rules: ConfigurableRiskRule[] = DEFAULT_RISK_RULES
): QrRiskAssessment {
  const activeRules = new Set(rules.filter(r => r.isEnabled).map(r => r.id));
  const indicators: QrRiskIndicator[] = [];

  const rawLower = parsed.raw.toLowerCase();
  const upiIdLower = parsed.upiId.toLowerCase();
  const payeeLower = (parsed.payeeName || '').toLowerCase();
  const noteLower = (parsed.transactionNote || '').toLowerCase();
  const allText = `${rawLower} ${upiIdLower} ${payeeLower} ${noteLower}`;

  // Rule 1: Deceptive Keywords
  if (activeRules.has('rule_deceptive_keywords')) {
    const matchedKeywords = DECEPTIVE_KEYWORDS.filter(kw => allText.includes(kw));
    if (matchedKeywords.length > 0) {
      indicators.push({
        ruleId: 'rule_deceptive_keywords',
        title: 'Deceptive Keywords Detected in QR Data',
        description: `QR text contains high-risk inducement terms: "${matchedKeywords.join(', ')}". Fraudulent payment requests frequently use these terms to prompt impulsive transfers.`,
        severity: 'high',
      });
    }
  }

  // Rule 2: Embedded External URL or Redirect
  if (activeRules.has('rule_embedded_external_url')) {
    const hasUrl = /https?:\/\/|www\.|\.link|\.bit\.ly|\.tinyurl|\.me\//i.test(allText);
    if (hasUrl) {
      indicators.push({
        ruleId: 'rule_embedded_external_url',
        title: 'Embedded External Web Link Detected',
        description: 'QR metadata includes an external web URL or redirect link. Legitimate UPI QR standees typically do not embed web links.',
        severity: 'high',
      });
    }
  }

  // Rule 3: Missing Payee Name
  if (activeRules.has('rule_missing_payee_name')) {
    if (!parsed.payeeName || parsed.payeeName.trim().length === 0) {
      indicators.push({
        ruleId: 'rule_missing_payee_name',
        title: 'Missing Registered Payee Identity',
        description: 'QR code does not provide a Payee Name (pn parameter). You cannot verify who will receive this payment before transferring.',
        severity: 'medium',
      });
    }
  }

  // Rule 4: Locked High Amount Without Merchant Code
  if (activeRules.has('rule_locked_unverified_amount')) {
    if (parsed.amount && parsed.amount > 0 && !parsed.merchantCode) {
      const isSuspiciousPreset = [299, 499, 999, 1499, 1999].includes(parsed.amount);
      if (isSuspiciousPreset || parsed.amount >= 2000) {
        indicators.push({
          ruleId: 'rule_locked_unverified_amount',
          title: `Locked Amount (₹${parsed.amount}) on Unverified Account`,
          description: `QR locks a fixed charge of ₹${parsed.amount} without an authentic merchant classification code (mc). Scams often lock fixed registration/claim fees.`,
          severity: 'medium',
        });
      }
    }
  }

  // Rule 5: Numeric / Throwaway Handle Obfuscation
  if (activeRules.has('rule_numeric_obfuscation')) {
    const username = upiIdLower.split('@')[0] || '';
    const digitsOnly = username.replace(/\D/g, '');
    const isPhoneNumber = digitsOnly.length === 10 && username.length === 10;
    // If username has 6+ digits but is not a standard 10-digit mobile number, or has random alphanumeric gibberish
    if (!isPhoneNumber && (digitsOnly.length >= 6 || /^[a-z0-9]{12,}$/.test(username))) {
      indicators.push({
        ruleId: 'rule_numeric_obfuscation',
        title: 'Obfuscated / Synthetic Account Handle',
        description: 'UPI address contains excessive numeric sequences or randomly generated characters resembling burner or temporary accounts.',
        severity: 'medium',
      });
    }
  }

  // Rule 6: Bare Handle Unformatted
  if (activeRules.has('rule_bare_handle_unformatted')) {
    if (!parsed.raw.toLowerCase().startsWith('upi://pay')) {
      indicators.push({
        ruleId: 'rule_bare_handle_unformatted',
        title: 'Bare UPI Address (Non-Standard QR Protocol)',
        description: 'Scanned input is a plain text UPI handle rather than an official NPCI QR payment URI with verified merchant envelopes.',
        severity: 'low',
      });
    }
  }

  // Score Calculation
  let riskScore = 0;
  for (const ind of indicators) {
    if (ind.severity === 'high') riskScore += 45;
    else if (ind.severity === 'medium') riskScore += 25;
    else riskScore += 10;
  }
  riskScore = Math.min(100, riskScore);

  let level: 'LOW' | 'MEDIUM' | 'HIGH' = 'LOW';
  if (riskScore >= 60 || indicators.some(i => i.severity === 'high')) {
    level = 'HIGH';
  } else if (riskScore >= 25 || indicators.some(i => i.severity === 'medium')) {
    level = 'MEDIUM';
  }

  const cautionAdvised = indicators.length > 0;

  let summary = 'No suspicious preliminary indicators detected in QR metadata.';
  let recommendedAction = 'Proceed with standard conscious spending review.';

  if (level === 'HIGH') {
    summary = `High preliminary risk: ${indicators.length} suspicious indicator(s) identified in QR metadata.`;
    recommendedAction = 'Do not proceed without independent verbal or in-person verification with the payee.';
  } else if (level === 'MEDIUM') {
    summary = `Caution advised: ${indicators.length} warning indicator(s) identified in QR data.`;
    recommendedAction = 'Verify recipient details directly with merchant staff before confirming payment.';
  } else if (indicators.length > 0) {
    summary = 'Minor format variance detected; exercise normal awareness.';
    recommendedAction = 'Confirm payee name appears on bank confirmation screen.';
  }

  return {
    level,
    score: riskScore,
    cautionAdvised,
    indicators,
    summary,
    recommendedAction,
  };
}
