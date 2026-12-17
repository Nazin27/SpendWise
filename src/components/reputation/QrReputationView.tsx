import React, { useState, useRef, useEffect, useMemo } from 'react';
import { useApp } from '../../context/AppContext';
import {
  parseUpiUri,
  normalizeUpiId,
  decodeQrFromImageFile,
} from '../../utils/upi';
import {
  validateQrFormat,
  assessQrRisk,
  DEFAULT_RISK_RULES,
} from '../../utils/qrRiskAssessment';
import {
  CommunityReport,
  ReportCategory,
  ModerationStatus,
  ReputationCategory,
  QrFormatValidationResult,
  QrRiskAssessment,
  ConfigurableRiskRule,
} from '../../types';
import {
  ShieldAlert,
  ShieldCheck,
  Shield,
  QrCode,
  Upload,
  Camera,
  Search,
  AlertTriangle,
  CheckCircle2,
  Clock,
  XCircle,
  HelpCircle,
  Sparkles,
  Info,
  ChevronRight,
  ArrowRight,
  Flag,
  Share2,
  RotateCcw,
  Edit2,
  Trash2,
  Lock,
  Layers,
  FileCheck,
  Copy,
  Check,
  X,
  FileText,
  Download,
  ExternalLink,
  Sliders,
  Settings2,
  SlidersHorizontal,
  CheckSquare,
  Square,
  AlertOctagon,
  ShieldQuestion,
  FileSearch,
} from 'lucide-react';
import { generateQrDataUrl, dataUrlToFile } from '../../utils/qrCodeGenerator';

interface QrReputationViewProps {
  onNavigateToPay: (params: { amount?: number; description?: string; upiId?: string }) => void;
}

export const QrReputationView: React.FC<QrReputationViewProps> = ({ onNavigateToPay }) => {
  const {
    upiIdentities,
    communityReports,
    moderationLogs,
    isAdminMode,
    toggleAdminMode,
    getUpiReputation,
    getUpiReports,
    getUserReportForUpi,
    registerScannedUpi,
    submitCommunityReport,
    updateUserReport,
    withdrawUserReport,
    moderateReport,
    flagUpiIdentity,
    currentUser,
    riskRules,
    toggleRiskRule,
    resetRiskRules,
  } = useApp();

  // Selected or looked-up UPI ID and raw URI string
  const [activeUpiId, setActiveUpiId] = useState<string>('unknown.clean@icici');
  const [activeRawQr, setActiveRawQr] = useState<string>(
    'upi://pay?pa=unknown.clean@icici&pn=Organic%20Earth%20Produce&am=250&cu=INR&mc=5411'
  );
  const [inputUpiString, setInputUpiString] = useState<string>('unknown.clean@icici');
  const [extractedAmount, setExtractedAmount] = useState<number | undefined>(250);
  const [extractedPayee, setExtractedPayee] = useState<string | undefined>('Organic Earth Produce');

  // Scanner UI states
  const [scanMode, setScanMode] = useState<'presets' | 'upload' | 'camera' | 'manual'>('presets');
  const [isScanningCamera, setIsScanningCamera] = useState(false);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  // Upload QR state
  const [uploadedImagePreview, setUploadedImagePreview] = useState<string | null>(null);
  const [uploadedFileName, setUploadedFileName] = useState<string | null>(null);
  const [uploadedFileSize, setUploadedFileSize] = useState<string | null>(null);
  const [decodedRawContent, setDecodedRawContent] = useState<string | null>(null);
  const [isDecoding, setIsDecoding] = useState<boolean>(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [copiedRaw, setCopiedRaw] = useState<boolean>(false);
  const [isDraggingOver, setIsDraggingOver] = useState<boolean>(false);

  // Results tab state: 'community' | 'format' | 'risk'
  const [activeResultTab, setActiveResultTab] = useState<'community' | 'format' | 'risk'>('community');

  // Risk Rules Modal state
  const [isRulesModalOpen, setIsRulesModalOpen] = useState(false);

  // Reporting Modal state
  const [isReportModalOpen, setIsReportModalOpen] = useState(false);
  const [reportCategory, setReportCategory] = useState<ReportCategory>('suspicious');
  const [reportDescription, setReportDescription] = useState('');
  const [reportTags, setReportTags] = useState<string[]>([]);
  const [evidenceNote, setEvidenceNote] = useState('');
  const [reportFeedbackMsg, setReportFeedbackMsg] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  // Editing existing report
  const [editingReportId, setEditingReportId] = useState<string | null>(null);

  // Admin filter
  const [adminStatusFilter, setAdminStatusFilter] = useState<string>('all');
  const [adminReasonInput, setAdminReasonInput] = useState<string>('');

  // Feed category & source filters
  const [feedCategoryFilter, setFeedCategoryFilter] = useState<'all' | ReportCategory>('all');
  const [feedSourceFilter, setFeedSourceFilter] = useState<'all' | 'user' | 'demo'>('all');
  const [presetTab, setPresetTab] = useState<'required' | 'fictional_demo' | 'standard'>('required');

  // Reason tag suggestions
  const COMMON_TAGS: Record<ReportCategory, string[]> = {
    suspicious: [
      'Counterfeit QR Sticker',
      'Cashback / Lottery Fraud',
      'Impersonation / Fake Bill',
      'Unsolicited Collect Request',
      'Double Charge Request',
      'Phishing Link',
      'Locked Fee Without Classification',
    ],
    spam: [
      'Spam Request',
      'Unsolicited Marketing',
      'Repeated Collect Demands',
    ],
    genuine: [
      'Authentic Merchant',
      'Official Transit Kiosk',
      'Verified Store Counter',
      'Fast Settlement',
    ],
    not_sure: [
      'Unverified Street Kiosk',
      'Temporary Pop-up',
      'Delayed Confirmation',
    ],
  };

  // Sample Preset QRs organized into Required Test Cases, Fictional Demos, and Realistic Scenarios
  const SAMPLE_PRESETS = [
    // --- 4 REQUIRED TEST CASES ---
    {
      id: 'req_zero_clean',
      label: 'Case 1: Zero Reports & No Warning Signs',
      group: 'required' as const,
      upiUri: 'upi://pay?pa=unknown.clean@icici&pn=Organic%20Earth%20Produce&am=250&cu=INR&mc=5411',
      description: 'Zero reports on record. Clean standard format with payee name & merchant MCC 5411. Status is UNVERIFIED with LOW risk.',
      badge: 'UNVERIFIED · Low Risk',
      badgeColor: 'bg-neutral-100 text-neutral-800 border-neutral-300',
    },
    {
      id: 'req_zero_suspicious',
      label: 'Case 2: Zero Reports + Suspicious Indicators',
      group: 'required' as const,
      upiUri: 'upi://pay?pa=lottery.claim99@ybl&am=499&tn=Lottery%20Claim%20Processing%20Fee',
      description: 'Zero reports in database BUT contains deceptive keywords ("lottery", "claim"), missing payee name & locked ₹499 amount.',
      badge: 'UNVERIFIED · Caution Advised',
      badgeColor: 'bg-amber-100 text-amber-900 border-amber-300',
    },
    {
      id: 'req_multiple_suspicious',
      label: 'Case 3: Multiple Suspicious Reports',
      group: 'required' as const,
      upiUri: 'upi://pay?pa=spam.test.a@example&pn=Demo%20Test%20Merchant%20A&am=350',
      description: '15 Suspicious · 3 Spam · 1 Genuine report on record from independent community accounts.',
      badge: '15 Suspicious Reports',
      badgeColor: 'bg-rose-100 text-rose-800 border-rose-300',
    },
    {
      id: 'req_multiple_genuine',
      label: 'Case 4: Multiple Genuine Reports',
      group: 'required' as const,
      upiUri: 'upi://pay?pa=verified.store@hdfc&pn=Heritage%20Books%20%26%20Stationery&am=450&cu=INR&mc=5942',
      description: '4 Genuine audited community reports on record. Official bookstore with positive member feedback.',
      badge: '4 Genuine Reports',
      badgeColor: 'bg-emerald-100 text-emerald-800 border-emerald-300',
    },

    // --- FICTIONAL DEMO TEST IDENTITIES ---
    {
      id: 'demo_test_a',
      label: 'spam.test.a@example',
      group: 'fictional_demo' as const,
      upiUri: 'upi://pay?pa=spam.test.a@example&pn=Demo%20Test%20Merchant%20A&am=350',
      description: '15 Suspicious · 3 Spam · 1 Genuine (19 Total Demo Reports)',
      badge: '15 Suspicious / 3 Spam',
      badgeColor: 'bg-rose-100 text-rose-800 border-rose-200',
    },
    {
      id: 'demo_test_b',
      label: 'spam.test.b@example',
      group: 'fictional_demo' as const,
      upiUri: 'upi://pay?pa=spam.test.b@example&pn=Demo%20Test%20Merchant%20B&am=500',
      description: '8 Suspicious · 5 Spam · 0 Genuine (13 Total Demo Reports)',
      badge: '8 Suspicious / 5 Spam',
      badgeColor: 'bg-rose-100 text-rose-800 border-rose-200',
    },
    {
      id: 'demo_test_unknown',
      label: 'unknown.test@example',
      group: 'fictional_demo' as const,
      upiUri: 'upi://pay?pa=unknown.test@example&pn=Demo%20Unknown%20Recipient&am=100',
      description: '0 Reports on record in community database (Demo Data)',
      badge: '0 Reports (Unverified)',
      badgeColor: 'bg-neutral-100 text-neutral-700 border-neutral-200',
    },

    // --- Standard Realistic Scenarios ---
    {
      id: 'high_risk',
      label: 'Fake Lottery Sticker (lucky.lottery99@ybl)',
      group: 'standard' as const,
      upiUri: 'upi://pay?pa=lucky.lottery99@ybl&pn=Lucky%20Instant%20Prize%20Claim&am=299&tn=Lottery%20Fee',
      description: 'Counterfeit paper sticker overlay scenario with admin flag',
      badge: 'High Community Concern',
      badgeColor: 'bg-rose-100 text-rose-800 border-rose-200',
    },
    {
      id: 'mixed',
      label: 'Metro Transit Kiosk (metro.fastpass@icici)',
      group: 'standard' as const,
      upiUri: 'upi://pay?pa=metro.fastpass@icici&pn=City%20Metro%20Fast%20Transit&am=100&tn=Transit%20Topup',
      description: 'Mostly genuine with occasional delayed token reports',
      badge: 'Mixed Reports',
      badgeColor: 'bg-teal-100 text-teal-800 border-teal-200',
    },
    {
      id: 'some_concern',
      label: 'Fresh Bites Deli (freshbites.cafe@oksbi)',
      group: 'standard' as const,
      upiUri: 'upi://pay?pa=freshbites.cafe@oksbi&pn=Fresh%20Bites%20Artisan%20Deli&am=450',
      description: 'Single duplicate charge report and marketing spam',
      badge: 'Some Concern',
      badgeColor: 'bg-amber-100 text-amber-800 border-amber-200',
    },
    {
      id: 'unreported',
      label: 'Green Leaf Organics (unreported.organicmarket@hdfc)',
      group: 'standard' as const,
      upiUri: 'upi://pay?pa=unreported.organicmarket@hdfc&pn=Green%20Leaf%20Organics&am=650',
      description: 'First scan of an uncatalogued recipient',
      badge: 'Unreported',
      badgeColor: 'bg-neutral-100 text-neutral-700 border-neutral-200',
    },
  ];

  // Process a scanned or selected UPI string
  const handleProcessUpiString = (raw: string) => {
    setActiveRawQr(raw);
    const parsed = parseUpiUri(raw);
    if (parsed.isValidUpi && parsed.upiId) {
      registerScannedUpi(parsed.upiId, parsed.payeeName);
      setActiveUpiId(parsed.upiId);
      setExtractedAmount(parsed.amount);
      setExtractedPayee(parsed.payeeName);
      setInputUpiString(parsed.upiId);
      setCameraError(null);
      setUploadError(null);
    } else {
      setCameraError('Unable to identify a valid UPI address in the input.');
      setUploadError(
        'QR code detected, but it does not contain a recognized UPI payment address (missing pa parameter).'
      );
    }
  };

  // Process uploaded QR code image file
  const processSelectedFile = async (file: File) => {
    setUploadError(null);
    setCameraError(null);
    setDecodedRawContent(null);
    setUploadedFileName(file.name);
    setUploadedFileSize(
      file.size > 1024 * 1024
        ? `${(file.size / (1024 * 1024)).toFixed(2)} MB`
        : `${Math.round(file.size / 1024)} KB`
    );

    const validMimes = ['image/png', 'image/jpeg', 'image/jpg'];
    const ext = file.name.split('.').pop()?.toLowerCase() || '';
    const validExts = ['png', 'jpg', 'jpeg'];
    const isValidFormat = validMimes.includes(file.type) || validExts.includes(ext);

    try {
      const previewUrl = URL.createObjectURL(file);
      setUploadedImagePreview(previewUrl);
    } catch {
      const reader = new FileReader();
      reader.onload = e => setUploadedImagePreview(e.target?.result as string);
      reader.readAsDataURL(file);
    }

    if (!isValidFormat) {
      setUploadError(
        `Unsupported file type (${file.type || ext || 'unknown'}). Please upload a valid PNG, JPG, or JPEG image.`
      );
      return;
    }

    setIsDecoding(true);

    try {
      const result = await decodeQrFromImageFile(file);
      if (result.success && result.data) {
        setDecodedRawContent(result.data);
        handleProcessUpiString(result.data);
      } else {
        setUploadError(
          result.error ||
          'No readable QR code found in this image. Please ensure the QR code is clearly visible, focused, and uncropped.'
        );
      }
    } catch (err: unknown) {
      setUploadError(
        err instanceof Error
          ? err.message
          : 'An unexpected error occurred while decoding the QR image.'
      );
    } finally {
      setIsDecoding(false);
    }
  };

  const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    await processSelectedFile(file);
  };

  const startCameraScanner = async () => {
    setCameraError(null);
    setIsScanningCamera(true);
    try {
      if (navigator.mediaDevices && navigator.mediaDevices.getUserMedia) {
        const stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: 'environment' },
        });
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          videoRef.current.play();
        }
      } else {
        setCameraError('Camera access not supported by browser. Please use photo upload or preset test QRs.');
      }
    } catch {
      setCameraError('Camera permission not granted or device camera unavailable. Use photo upload or manual search.');
    }
  };

  const stopCameraScanner = () => {
    if (videoRef.current && videoRef.current.srcObject) {
      const stream = videoRef.current.srcObject as MediaStream;
      stream.getTracks().forEach(track => track.stop());
      videoRef.current.srcObject = null;
    }
    setIsScanningCamera(false);
  };

  useEffect(() => {
    return () => {
      stopCameraScanner();
    };
  }, []);

  // Compute Reputation and Layer Assessments for current active UPI
  const reputation = getUpiReputation(activeUpiId);
  const reportsList = getUpiReports(activeUpiId);
  const userExistingReport = getUserReportForUpi(activeUpiId);

  // Compute Parsed URI, Format Validation, and Risk Assessment
  const parsedUri = useMemo(() => {
    if (activeRawQr) {
      return parseUpiUri(activeRawQr);
    }
    return parseUpiUri(`upi://pay?pa=${activeUpiId}&pn=${encodeURIComponent(extractedPayee || '')}`);
  }, [activeRawQr, activeUpiId, extractedPayee]);

  const formatValidation: QrFormatValidationResult = useMemo(() => {
    return validateQrFormat(parsedUri);
  }, [parsedUri]);

  const riskAssessment: QrRiskAssessment = useMemo(() => {
    return assessQrRisk(parsedUri, riskRules);
  }, [parsedUri, riskRules]);

  // Filtered feed of reports
  const filteredFeed = reportsList
    .filter(r => (feedCategoryFilter === 'all' ? true : r.category === feedCategoryFilter))
    .filter(r => {
      if (feedSourceFilter === 'user') return r.source === 'user' || r.isDemo === false;
      if (feedSourceFilter === 'demo') return r.source === 'demo' || r.isDemo === true;
      return true;
    })
    .filter(r => !r.isWithdrawn);

  // Badge configuration strictly observing Unknown QR & Risk Assessment Requirements:
  // - Zero reports MUST display Status: UNVERIFIED
  // - Zero reports MUST NEVER automatically be classified as safe or genuine
  // - If indicators are detected, show caution warning even when zero community reports
  // - Never claim fraudulent without reliable evidence
  const getReputationBadge = () => {
    if (reputation.activeCount === 0) {
      if (riskAssessment.cautionAdvised) {
        return {
          statusText: 'UNVERIFIED — CAUTION ADVISED',
          subText: 'No community reports on record · Suspicious indicators detected in QR structure',
          bannerBg: 'bg-amber-50 border-amber-300 text-amber-950',
          badgeBg: 'bg-amber-600 text-white',
          icon: AlertTriangle,
          iconColor: 'text-amber-600',
          isUnverified: true,
          cautionAdvised: true,
        };
      }

      return {
        statusText: 'UNVERIFIED',
        subText: '0 Suspicious · 0 Spam · 0 Genuine (0 Community Reports)',
        bannerBg: 'bg-neutral-50 border-neutral-300 text-neutral-800',
        badgeBg: 'bg-neutral-700 text-white',
        icon: Shield,
        iconColor: 'text-neutral-500',
        isUnverified: true,
        cautionAdvised: false,
      };
    }

    if (reputation.suspiciousCount > 0) {
      return {
        statusText: 'Community-reported suspicious activity',
        subText: `${reputation.suspiciousCount} Suspicious · ${reputation.spamCount} Spam · ${reputation.genuineCount} Genuine (${reputation.totalReports} Total Reports)`,
        bannerBg: reputation.suspiciousCount >= 3 ? 'bg-rose-50 border-rose-300 text-rose-950' : 'bg-amber-50 border-amber-300 text-amber-950',
        badgeBg: reputation.suspiciousCount >= 3 ? 'bg-rose-600 text-white' : 'bg-amber-600 text-white',
        icon: reputation.suspiciousCount >= 3 ? ShieldAlert : AlertTriangle,
        iconColor: reputation.suspiciousCount >= 3 ? 'text-rose-600' : 'text-amber-600',
        isUnverified: false,
        cautionAdvised: true,
      };
    }

    if (reputation.spamCount > 0) {
      return {
        statusText: 'Community-reported spam activity',
        subText: `${reputation.suspiciousCount} Suspicious · ${reputation.spamCount} Spam · ${reputation.genuineCount} Genuine (${reputation.totalReports} Total Reports)`,
        bannerBg: 'bg-amber-50 border-amber-300 text-amber-950',
        badgeBg: 'bg-amber-600 text-white',
        icon: AlertTriangle,
        iconColor: 'text-amber-600',
        isUnverified: false,
        cautionAdvised: true,
      };
    }

    if (reputation.genuineCount >= 2 && reputation.suspiciousCount === 0 && reputation.spamCount === 0) {
      return {
        statusText: `Community feedback (${reputation.genuineCount} genuine reports on record)`,
        subText: `${reputation.genuineCount} Genuine · 0 Suspicious · 0 Spam`,
        bannerBg: 'bg-emerald-50 border-emerald-300 text-emerald-950',
        badgeBg: 'bg-[#1B4332] text-white',
        icon: ShieldCheck,
        iconColor: 'text-[#2D6A4F]',
        isUnverified: false,
        cautionAdvised: false,
      };
    }

    return {
      statusText: 'MIXED COMMUNITY REPORTS',
      subText: `${reputation.suspiciousCount} Suspicious · ${reputation.spamCount} Spam · ${reputation.genuineCount} Genuine`,
      bannerBg: 'bg-teal-50 border-teal-300 text-teal-950',
      badgeBg: 'bg-teal-700 text-white',
      icon: ShieldCheck,
      iconColor: 'text-teal-700',
      isUnverified: false,
      cautionAdvised: false,
    };
  };

  const badgeConfig = getReputationBadge();
  const BadgeIcon = badgeConfig.icon;

  const handleOpenReportModal = (isEdit = false) => {
    if (isEdit && userExistingReport) {
      setEditingReportId(userExistingReport.id);
      setReportCategory(userExistingReport.category);
      setReportDescription(userExistingReport.description || '');
      setReportTags(userExistingReport.reasonTags || []);
      setEvidenceNote(userExistingReport.evidenceNote || '');
    } else {
      setEditingReportId(null);
      setReportCategory('suspicious');
      setReportDescription('');
      setReportTags([]);
      setEvidenceNote('');
    }
    setReportFeedbackMsg(null);
    setIsReportModalOpen(true);
  };

  const handleSubmitReport = (e: React.FormEvent) => {
    e.preventDefault();
    if (editingReportId) {
      updateUserReport(editingReportId, {
        category: reportCategory,
        description: reportDescription.trim() || undefined,
        reasonTags: reportTags,
        evidenceNote: evidenceNote.trim() || undefined,
      });
      setReportFeedbackMsg({ type: 'success', text: 'Your community report was updated successfully.' });
      setTimeout(() => {
        setIsReportModalOpen(false);
      }, 1200);
    } else {
      const res = submitCommunityReport({
        upiId: activeUpiId,
        category: reportCategory,
        description: reportDescription.trim() || undefined,
        reasonTags: reportTags,
        evidenceNote: evidenceNote.trim() || undefined,
      });

      if (res.success) {
        setReportFeedbackMsg({ type: 'success', text: res.message });
        setTimeout(() => {
          setIsReportModalOpen(false);
        }, 1200);
      } else {
        setReportFeedbackMsg({ type: 'error', text: res.message });
      }
    }
  };

  const toggleTag = (tag: string) => {
    if (reportTags.includes(tag)) {
      setReportTags(reportTags.filter(t => t !== tag));
    } else {
      setReportTags([...reportTags, tag]);
    }
  };

  return (
    <div className="space-y-6">
      {/* Top Banner & Awareness Header */}
      <div className="bg-[#1B4332] text-white rounded-2xl p-6 md:p-8 shadow-sm relative overflow-hidden">
        <div className="relative z-10 space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <span className="text-xs uppercase tracking-wider font-semibold text-[#74C69D] bg-white/10 px-2.5 py-1 rounded-md flex items-center gap-1.5">
                <ShieldCheck className="w-3.5 h-3.5 text-[#74C69D]" />
                Unknown QR & UPI Risk Shield
              </span>
              <span className="text-xs text-[#D8F3DC]/70 hidden sm:inline">
                Community Reputation + QR Format + Risk Indicators
              </span>
            </div>

            <div className="flex items-center gap-2">
              <button
                onClick={() => setIsRulesModalOpen(true)}
                className="px-3 py-1 text-xs font-semibold rounded-lg bg-white/10 hover:bg-white/20 text-[#D8F3DC] border border-white/20 transition-colors flex items-center gap-1.5"
                title="Configure risk detection rules"
              >
                <SlidersHorizontal className="w-3 h-3 text-[#74C69D]" />
                <span>Configure Rules ({riskRules.filter(r => r.isEnabled).length}/{riskRules.length})</span>
              </button>

              <button
                onClick={() => toggleAdminMode()}
                className={`px-3 py-1 text-xs font-semibold rounded-lg border transition-colors flex items-center gap-1.5 ${
                  isAdminMode
                    ? 'bg-amber-400 text-amber-950 border-amber-300 shadow-xs'
                    : 'bg-white/10 text-[#D8F3DC] border-white/20 hover:bg-white/20'
                }`}
              >
                <Lock className="w-3 h-3" />
                <span>{isAdminMode ? 'Admin Active' : 'Moderator Portal'}</span>
              </button>
            </div>
          </div>

          <h1 className="text-2xl md:text-3xl font-extrabold tracking-tight">
            Community QR Safety & UPI Reputation
          </h1>
          <p className="text-xs md:text-sm text-[#D8F3DC]/90 max-w-2xl text-balance">
            Inspect any UPI ID with multi-layer verification: Community feedback, QR format validation, and preliminary structural risk indicators.
          </p>
        </div>
      </div>

      {/* QR SCANNER & LOOKUP WORKSPACE */}
      <div className="bg-white rounded-2xl border border-neutral-200/90 p-5 md:p-6 shadow-xs space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-neutral-100">
          <div>
            <h2 className="text-base font-bold text-[#191E1D]">QR Scanner & Lookup</h2>
            <p className="text-xs text-neutral-500">
              Scan, upload, or choose from required test cases to verify recipient safety
            </p>
          </div>

          {/* Mode switch */}
          <div className="flex items-center gap-1 p-1 bg-[#FCFBF7] border border-neutral-200 rounded-xl text-xs">
            <button
              onClick={() => {
                stopCameraScanner();
                setScanMode('presets');
              }}
              className={`px-3 py-1 font-semibold rounded-lg transition-colors ${
                scanMode === 'presets' ? 'bg-[#1B4332] text-white' : 'text-neutral-600 hover:text-neutral-900'
              }`}
            >
              Presets
            </button>
            <button
              onClick={() => {
                stopCameraScanner();
                setScanMode('manual');
              }}
              className={`px-3 py-1 font-semibold rounded-lg transition-colors ${
                scanMode === 'manual' ? 'bg-[#1B4332] text-white' : 'text-neutral-600 hover:text-neutral-900'
              }`}
            >
              Type UPI
            </button>
            <button
              onClick={() => {
                stopCameraScanner();
                setScanMode('upload');
                fileInputRef.current?.click();
              }}
              className={`px-3 py-1 font-semibold rounded-lg transition-colors flex items-center gap-1 ${
                scanMode === 'upload' ? 'bg-[#1B4332] text-white' : 'text-neutral-600 hover:text-neutral-900'
              }`}
            >
              <Upload className="w-3 h-3" />
              <span>Upload QR</span>
            </button>
            <button
              onClick={() => {
                setScanMode('camera');
                startCameraScanner();
              }}
              className={`px-3 py-1 font-semibold rounded-lg transition-colors flex items-center gap-1 ${
                scanMode === 'camera' ? 'bg-[#1B4332] text-white' : 'text-neutral-600 hover:text-neutral-900'
              }`}
            >
              <Camera className="w-3 h-3" />
              <span>Camera</span>
            </button>
          </div>
        </div>

        {/* Hidden file input */}
        <input
          ref={fileInputRef}
          type="file"
          accept="image/png, image/jpeg, image/jpg, .png, .jpg, .jpeg"
          className="hidden"
          onClick={e => {
            (e.target as HTMLInputElement).value = '';
          }}
          onChange={handleImageUpload}
        />

        {/* Upload QR mode workspace */}
        {scanMode === 'upload' && (
          <div className="space-y-4">
            {!uploadedImagePreview ? (
              <div
                onDragOver={e => {
                  e.preventDefault();
                  setIsDraggingOver(true);
                }}
                onDragLeave={() => setIsDraggingOver(false)}
                onDrop={async e => {
                  e.preventDefault();
                  setIsDraggingOver(false);
                  const file = e.dataTransfer.files?.[0];
                  if (file) await processSelectedFile(file);
                }}
                onClick={() => fileInputRef.current?.click()}
                className={`border-2 border-dashed rounded-2xl p-8 text-center cursor-pointer transition-all flex flex-col items-center justify-center space-y-3 ${
                  isDraggingOver
                    ? 'border-[#1B4332] bg-[#EBF7EE]'
                    : 'border-neutral-300 bg-[#FCFBF7] hover:border-[#1B4332]/60 hover:bg-[#F3F8F4]'
                }`}
              >
                <div className="w-12 h-12 rounded-full bg-[#EBF7EE] text-[#1B4332] flex items-center justify-center">
                  <Upload className="w-6 h-6" />
                </div>
                <div className="space-y-1">
                  <p className="text-sm font-bold text-[#191E1D]">
                    Click or drag & drop a QR code image
                  </p>
                  <p className="text-xs text-neutral-500">
                    Supports PNG, JPG, and JPEG. Analyzed client-side with zero server transmission.
                  </p>
                </div>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4 p-4 bg-[#FCFBF7] border border-neutral-200 rounded-xl">
                <div className="flex flex-col items-center justify-center space-y-2">
                  <div className="w-36 h-36 rounded-xl border border-neutral-200 overflow-hidden bg-white p-1 shadow-2xs">
                    <img
                      src={uploadedImagePreview}
                      alt="Uploaded QR Code Preview"
                      className="w-full h-full object-contain"
                    />
                  </div>
                  <div className="text-center">
                    <span className="text-xs font-semibold text-neutral-700 block truncate max-w-[160px]">
                      {uploadedFileName}
                    </span>
                    <span className="text-[10px] text-neutral-400">{uploadedFileSize}</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="text-[11px] font-semibold text-[#1B4332] hover:underline flex items-center gap-1"
                  >
                    <RotateCcw className="w-3 h-3" />
                    <span>Upload different image</span>
                  </button>
                </div>

                <div className="md:col-span-2 space-y-3 flex flex-col justify-center">
                  {isDecoding && (
                    <div className="p-3 bg-blue-50 border border-blue-200 rounded-xl text-xs text-blue-900 flex items-center gap-2">
                      <div className="w-4 h-4 border-2 border-blue-600 border-t-transparent rounded-full animate-spin" />
                      <span>Decoding QR pattern and verifying checksums...</span>
                    </div>
                  )}

                  {uploadError && (
                    <div className="p-3 bg-rose-50 border border-rose-200 rounded-xl text-xs text-rose-900 flex items-start gap-2">
                      <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
                      <span>{uploadError}</span>
                    </div>
                  )}

                  {decodedRawContent && (
                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between">
                        <span className="text-[11px] font-bold uppercase text-neutral-500">
                          Decoded Raw QR Content
                        </span>
                        <button
                          type="button"
                          onClick={() => {
                            navigator.clipboard.writeText(decodedRawContent);
                            setCopiedRaw(true);
                            setTimeout(() => setCopiedRaw(false), 1500);
                          }}
                          className="text-[11px] font-semibold text-[#1B4332] flex items-center gap-1"
                        >
                          {copiedRaw ? <Check className="w-3 h-3 text-emerald-600" /> : <Copy className="w-3 h-3" />}
                          <span>{copiedRaw ? 'Copied' : 'Copy URI'}</span>
                        </button>
                      </div>
                      <div className="p-2.5 bg-neutral-900 text-emerald-400 font-mono text-[11px] rounded-lg break-all">
                        {decodedRawContent}
                      </div>
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>
        )}

        {/* Camera mode */}
        {scanMode === 'camera' && (
          <div className="p-4 bg-neutral-900 rounded-xl text-white space-y-3 text-center">
            <div className="max-w-xs mx-auto relative rounded-lg overflow-hidden aspect-square bg-neutral-800 flex items-center justify-center border-2 border-dashed border-[#74C69D]">
              <video ref={videoRef} className="w-full h-full object-cover" playsInline />
              <div className="absolute inset-0 border-2 border-emerald-400/40 pointer-events-none flex items-center justify-center">
                <span className="text-xs bg-black/60 px-2 py-1 rounded text-white">Point at UPI QR code</span>
              </div>
            </div>
            {cameraError && (
              <div className="p-2.5 bg-rose-950/80 text-rose-200 text-xs rounded-lg max-w-md mx-auto">
                {cameraError}
              </div>
            )}
            <button
              onClick={stopCameraScanner}
              className="px-4 py-1.5 text-xs font-semibold bg-white/20 hover:bg-white/30 rounded-lg text-white"
            >
              Close Camera
            </button>
          </div>
        )}

        {/* Manual search input */}
        {scanMode === 'manual' && (
          <form
            onSubmit={e => {
              e.preventDefault();
              if (inputUpiString.trim()) {
                handleProcessUpiString(inputUpiString);
              }
            }}
            className="flex items-center gap-2"
          >
            <div className="relative flex-1">
              <Search className="w-4 h-4 text-neutral-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={inputUpiString}
                onChange={e => setInputUpiString(e.target.value)}
                placeholder="Enter recipient UPI ID (e.g. unknown.clean@icici or lottery.claim99@ybl)"
                className="w-full pl-9 pr-4 py-2 text-xs bg-[#FCFBF7] border border-neutral-300 rounded-xl focus:outline-none focus:ring-1 focus:ring-[#1B4332]"
              />
            </div>
            <button
              type="submit"
              className="px-4 py-2 text-xs font-semibold text-white bg-[#1B4332] hover:bg-[#2D6A4F] rounded-xl transition-colors shadow-2xs whitespace-nowrap"
            >
              Lookup Reputation
            </button>
          </form>
        )}

        {/* Preset quick test buttons */}
        {scanMode === 'presets' && (
          <div className="space-y-3">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
              <div>
                <span className="font-bold text-[#191E1D]">Testing Presets & Unknown QR Test Scenarios:</span>
                <p className="text-[11px] text-neutral-500">
                  Select a test case or simulate scanning its generated QR code image
                </p>
              </div>
              <div className="flex items-center gap-1 p-0.5 bg-[#FCFBF7] border border-neutral-200 rounded-lg">
                <button
                  type="button"
                  onClick={() => setPresetTab('required')}
                  className={`px-2.5 py-1 text-xs font-semibold rounded-md transition-colors ${
                    presetTab === 'required'
                      ? 'bg-[#1B4332] text-white shadow-xs'
                      : 'text-neutral-600 hover:text-neutral-900'
                  }`}
                >
                  4 Required Test Cases
                </button>
                <button
                  type="button"
                  onClick={() => setPresetTab('fictional_demo')}
                  className={`px-2.5 py-1 text-xs font-semibold rounded-md transition-colors ${
                    presetTab === 'fictional_demo'
                      ? 'bg-[#1B4332] text-white shadow-xs'
                      : 'text-neutral-600 hover:text-neutral-900'
                  }`}
                >
                  Fictional Demo IDs (3)
                </button>
                <button
                  type="button"
                  onClick={() => setPresetTab('standard')}
                  className={`px-2.5 py-1 text-xs font-semibold rounded-md transition-colors ${
                    presetTab === 'standard'
                      ? 'bg-[#1B4332] text-white shadow-xs'
                      : 'text-neutral-600 hover:text-neutral-900'
                  }`}
                >
                  Standard Scenarios (4)
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-2 gap-3">
              {SAMPLE_PRESETS.filter(p => p.group === presetTab).map(preset => {
                const parsed = parseUpiUri(preset.upiUri);
                const isSelected = normalizeUpiId(activeUpiId) === normalizeUpiId(parsed.upiId);

                return (
                  <div
                    key={preset.id}
                    className={`p-3.5 rounded-xl border transition-all space-y-2 flex flex-col justify-between ${
                      isSelected
                        ? 'border-[#1B4332] bg-[#EBF7EE] shadow-2xs ring-1 ring-[#1B4332]'
                        : 'border-neutral-200 bg-[#FCFBF7] hover:border-neutral-300'
                    }`}
                  >
                    <div className="space-y-1">
                      <div className="flex items-center justify-between gap-1">
                        <span className="text-xs font-bold text-[#191E1D] truncate">{preset.label}</span>
                        <span className={`text-[10px] font-bold px-1.5 py-0.5 rounded border shrink-0 ${preset.badgeColor}`}>
                          {preset.badge}
                        </span>
                      </div>
                      <div className="font-mono text-[11px] text-[#1B4332] font-semibold truncate">
                        {parsed.upiId}
                      </div>
                      <p className="text-[11px] text-neutral-500 leading-snug">
                        {preset.description}
                      </p>
                    </div>

                    <div className="flex items-center gap-1.5 pt-1">
                      <button
                        type="button"
                        onClick={() => handleProcessUpiString(preset.upiUri)}
                        className="flex-1 py-1.5 px-2 text-[11px] font-semibold text-white bg-[#1B4332] hover:bg-[#2D6A4F] rounded-lg transition-colors text-center shadow-xs"
                      >
                        Inspect Safety & Risk
                      </button>
                      <button
                        type="button"
                        title="Generate QR code and run through the image upload decoder"
                        onClick={async () => {
                          const dataUrl = await generateQrDataUrl(preset.upiUri);
                          if (dataUrl) {
                            const file = dataUrlToFile(dataUrl, `${parsed.upiId}_qr.png`);
                            setScanMode('upload');
                            await processSelectedFile(file);
                          }
                        }}
                        className="py-1.5 px-2.5 text-[11px] font-semibold text-[#1B4332] bg-white border border-[#1B4332]/30 hover:bg-[#EBF7EE] rounded-lg transition-colors flex items-center gap-1"
                      >
                        <QrCode className="w-3.5 h-3.5 text-[#2D6A4F]" />
                        <span>Test Scan</span>
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>

      {/* REPUTATION & RISK ASSESSMENT RESULT SCREEN */}
      <div className="bg-white rounded-2xl border border-neutral-200/90 shadow-xs overflow-hidden space-y-6 p-6 md:p-8">
        {/* Recipient Identity Header */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-4 border-b border-neutral-100">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <span className="text-[11px] font-bold uppercase tracking-wider text-neutral-500">
                Scanned Recipient Identity
              </span>
              <span className="text-xs text-neutral-400">·</span>
              <span className="text-xs text-neutral-500 font-medium">Multi-Layer Assessment</span>
            </div>

            <div className="flex flex-wrap items-baseline gap-2">
              <h2 className="text-xl md:text-2xl font-extrabold text-[#191E1D] font-mono tracking-tight">
                {reputation.upiId}
              </h2>
              {extractedPayee && (
                <span className="text-sm font-semibold text-neutral-600">
                  ({extractedPayee})
                </span>
              )}
            </div>

            <p className="text-[11px] text-neutral-500">
              *The payee name is self-reported in QR metadata; community reputation and preliminary risk rules evaluate the actual VPA identifier and structural payload.
            </p>
          </div>

          <div className="flex items-center gap-2 self-start md:self-center">
            <button
              onClick={() => handleOpenReportModal(false)}
              className="px-4 py-2 text-xs font-semibold text-[#1B4332] bg-[#EBF7EE] hover:bg-[#D8F3DC] border border-[#1B4332]/20 rounded-xl transition-colors flex items-center gap-1.5"
            >
              <Share2 className="w-3.5 h-3.5 text-[#2D6A4F]" />
              <span>Share Experience</span>
            </button>

            <button
              onClick={() =>
                onNavigateToPay({
                  amount: extractedAmount,
                  description: extractedPayee || `Payment to ${reputation.upiId}`,
                  upiId: reputation.upiId,
                })
              }
              className="px-4 py-2 text-xs font-semibold text-white bg-[#1B4332] hover:bg-[#2D6A4F] rounded-xl transition-colors flex items-center gap-1.5 shadow-xs"
            >
              <span>Check Payment Impact</span>
              <ArrowRight className="w-3.5 h-3.5 text-[#74C69D]" />
            </button>
          </div>
        </div>

        {/* PRIMARY STATUS & SAFETY BANNER */}
        <div className={`p-5 md:p-6 rounded-2xl border ${badgeConfig.bannerBg} space-y-3`}>
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-white shadow-2xs flex items-center justify-center shrink-0">
                <BadgeIcon className={`w-6 h-6 ${badgeConfig.iconColor}`} />
              </div>
              <div>
                <span className={`text-[11px] font-extrabold px-2.5 py-0.5 rounded-full uppercase tracking-wider inline-block ${badgeConfig.badgeBg}`}>
                  {badgeConfig.statusText}
                </span>
                <p className="text-xs opacity-80 pt-0.5 font-medium">{badgeConfig.subText}</p>
              </div>
            </div>

            {reputation.hasPendingModeration && (
              <span className="text-[11px] font-semibold text-amber-800 bg-amber-100/90 px-2.5 py-1 rounded-lg flex items-center gap-1 self-start sm:self-auto">
                <Clock className="w-3.5 h-3.5" />
                Moderation in progress
              </span>
            )}
          </div>

          {/* CAUTION WARNING BANNER (When suspicious indicators are detected, even with zero community reports) */}
          {riskAssessment.cautionAdvised && (
            <div className="p-3.5 bg-amber-100/80 border border-amber-300 rounded-xl text-amber-950 text-xs space-y-1">
              <div className="flex items-center gap-2 font-bold text-amber-900">
                <AlertTriangle className="w-4 h-4 text-amber-700 shrink-0" />
                <span>Caution Warning: Preliminary Risk Indicators Detected</span>
              </div>
              <p className="leading-relaxed">
                Even though {reputation.activeCount === 0 ? 'zero community reports exist on record' : 'community reports are present'},
                CashMind detected <strong>{riskAssessment.indicators.length} warning flag(s)</strong> in this QR code's structure:
                {' '}{riskAssessment.indicators.map(i => i.title).join('; ')}.
                Do not transfer funds until you have verified the recipient.
              </p>
            </div>
          )}

          {/* ZERO REPORTS UNVERIFIED POLICY NOTICE */}
          {badgeConfig.isUnverified && (
            <div className="p-3 bg-white/90 rounded-xl border border-black/5 text-xs text-neutral-700 space-y-1">
              <div className="font-bold text-[#191E1D] flex items-center gap-1.5">
                <Shield className="w-3.5 h-3.5 text-neutral-600" />
                <span>Unknown QR Safety Rule:</span>
              </div>
              <p className="leading-relaxed">
                <strong>An unverified QR code is NEVER automatically classified as safe.</strong> Zero reports simply means this recipient has not been reviewed by the CashMind community yet.
              </p>
            </div>
          )}

          {/* Explicit Report Counts & Non-Fraudulent Policy Strip */}
          <div className="p-3 bg-white/90 backdrop-blur-2xs rounded-xl border border-black/5 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
            <div className="flex items-center gap-1.5 flex-wrap">
              <span className="font-bold text-[#191E1D]">Report Counts:</span>
              <span className="font-bold text-rose-800 bg-rose-50 px-2 py-0.5 rounded border border-rose-200">
                {reputation.suspiciousCount} Suspicious
              </span>
              <span className="font-bold text-amber-800 bg-amber-50 px-2 py-0.5 rounded border border-amber-200">
                {reputation.spamCount} Spam
              </span>
              <span className="font-bold text-emerald-800 bg-emerald-50 px-2 py-0.5 rounded border border-emerald-200">
                {reputation.genuineCount} Genuine
              </span>
              <span className="text-neutral-500 font-mono text-[11px]">
                ({reputation.totalReports} total reports)
              </span>
            </div>

            <span className="text-[11px] text-neutral-500 font-medium">
              *Community-powered informational metric, not an official bank fraud determination.
            </span>
          </div>

          {/* Safety Recommendation Message (Displaying exact required text for zero reports) */}
          <div className="p-4 bg-white/80 backdrop-blur-2xs rounded-xl border border-black/5 text-xs leading-relaxed space-y-1">
            <div className="font-bold flex items-center gap-1.5 text-[#1B4332]">
              <Info className="w-3.5 h-3.5" />
              <span>Safety Recommendation:</span>
            </div>
            <p className="opacity-95 font-medium">{reputation.safetyRecommendation}</p>
          </div>
        </div>

        {/* 3-DIMENSIONAL ASSESSMENT SUMMARY BAR */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          {/* Dimension 1: Community Reputation */}
          <button
            type="button"
            onClick={() => setActiveResultTab('community')}
            className={`p-3.5 rounded-xl border text-left transition-all ${
              activeResultTab === 'community'
                ? 'bg-[#EBF7EE] border-[#1B4332] shadow-2xs ring-1 ring-[#1B4332]'
                : 'bg-[#FCFBF7] border-neutral-200 hover:border-neutral-300'
            }`}
          >
            <div className="flex items-center justify-between gap-1">
              <span className="text-[10px] font-bold uppercase tracking-wider text-neutral-500 flex items-center gap-1">
                <ShieldCheck className="w-3.5 h-3.5 text-[#1B4332]" />
                1. Community Reputation
              </span>
              <span
                className={`text-[10px] font-bold px-1.5 py-0.5 rounded ${
                  reputation.activeCount === 0
                    ? 'bg-neutral-200 text-neutral-700'
                    : reputation.suspiciousCount > 0
                    ? 'bg-rose-100 text-rose-800'
                    : 'bg-emerald-100 text-emerald-800'
                }`}
              >
                {reputation.activeCount === 0 ? 'UNVERIFIED' : `${reputation.activeCount} Reports`}
              </span>
            </div>
            <div className="text-sm font-bold text-[#191E1D] pt-1">
              {reputation.activeCount === 0
                ? 'Zero Reports on Record'
                : reputation.suspiciousCount > 0
                ? 'Suspicious Feedback Logged'
                : 'Genuine Member Reports'}
            </div>
            <p className="text-[11px] text-neutral-500 pt-0.5 truncate">
              {reputation.activeCount === 0
                ? 'Requires independent verification'
                : `${reputation.suspiciousCount} suspicious, ${reputation.genuineCount} genuine`}
            </p>
          </button>

          {/* Dimension 2: QR Format Validation */}
          <button
            type="button"
            onClick={() => setActiveResultTab('format')}
            className={`p-3.5 rounded-xl border text-left transition-all ${
              activeResultTab === 'format'
                ? 'bg-[#EBF7EE] border-[#1B4332] shadow-2xs ring-1 ring-[#1B4332]'
                : 'bg-[#FCFBF7] border-neutral-200 hover:border-neutral-300'
            }`}
          >
            <div className="flex items-center justify-between gap-1">
              <span className="text-[10px] font-bold uppercase tracking-wider text-neutral-500 flex items-center gap-1">
                <FileCheck className="w-3.5 h-3.5 text-[#1B4332]" />
                2. QR Format Validation
              </span>
              <span
                className={`text-[10px] font-bold px-1.5 py-0.5 rounded ${
                  formatValidation.isValid ? 'bg-emerald-100 text-emerald-800' : 'bg-amber-100 text-amber-800'
                }`}
              >
                {formatValidation.scheme === 'upi_uri' ? 'NPCI Protocol' : 'Bare UPI'}
              </span>
            </div>
            <div className="text-sm font-bold text-[#191E1D] pt-1">
              {formatValidation.scheme === 'upi_uri' ? 'Standard upi://pay URI' : 'Plain Text UPI Handle'}
            </div>
            <p className="text-[11px] text-neutral-500 pt-0.5 truncate">
              {formatValidation.checks.length} structural parameters checked
            </p>
          </button>

          {/* Dimension 3: Preliminary Risk Indicators */}
          <button
            type="button"
            onClick={() => setActiveResultTab('risk')}
            className={`p-3.5 rounded-xl border text-left transition-all ${
              activeResultTab === 'risk'
                ? 'bg-[#EBF7EE] border-[#1B4332] shadow-2xs ring-1 ring-[#1B4332]'
                : 'bg-[#FCFBF7] border-neutral-200 hover:border-neutral-300'
            }`}
          >
            <div className="flex items-center justify-between gap-1">
              <span className="text-[10px] font-bold uppercase tracking-wider text-neutral-500 flex items-center gap-1">
                <AlertTriangle className="w-3.5 h-3.5 text-amber-600" />
                3. Risk Indicators
              </span>
              <span
                className={`text-[10px] font-bold px-1.5 py-0.5 rounded ${
                  riskAssessment.level === 'HIGH'
                    ? 'bg-rose-100 text-rose-800'
                    : riskAssessment.level === 'MEDIUM'
                    ? 'bg-amber-100 text-amber-800'
                    : 'bg-emerald-100 text-emerald-800'
                }`}
              >
                {riskAssessment.level} RISK ({riskAssessment.score}/100)
              </span>
            </div>
            <div className="text-sm font-bold text-[#191E1D] pt-1">
              {riskAssessment.indicators.length === 0
                ? 'Zero Risk Flags Detected'
                : `${riskAssessment.indicators.length} Warning Flag(s) Detected`}
            </div>
            <p className="text-[11px] text-neutral-500 pt-0.5 truncate">
              {riskAssessment.cautionAdvised ? 'Caution advised before paying' : 'Clean preliminary structure'}
            </p>
          </button>
        </div>

        {/* RESULTS TAB NAVIGATION */}
        <div className="flex items-center gap-1 border-b border-neutral-200">
          <button
            type="button"
            onClick={() => setActiveResultTab('community')}
            className={`pb-2.5 px-3 text-xs font-bold border-b-2 transition-colors flex items-center gap-1.5 ${
              activeResultTab === 'community'
                ? 'border-[#1B4332] text-[#1B4332]'
                : 'border-transparent text-neutral-500 hover:text-neutral-900'
            }`}
          >
            <ShieldCheck className="w-4 h-4" />
            <span>Community Reputation</span>
            <span className="text-[10px] bg-neutral-100 text-neutral-700 px-1.5 py-0.2 rounded-full font-mono">
              {reputation.activeCount}
            </span>
          </button>

          <button
            type="button"
            onClick={() => setActiveResultTab('format')}
            className={`pb-2.5 px-3 text-xs font-bold border-b-2 transition-colors flex items-center gap-1.5 ${
              activeResultTab === 'format'
                ? 'border-[#1B4332] text-[#1B4332]'
                : 'border-transparent text-neutral-500 hover:text-neutral-900'
            }`}
          >
            <FileCheck className="w-4 h-4" />
            <span>QR Format Validation</span>
            <span className="text-[10px] bg-neutral-100 text-neutral-700 px-1.5 py-0.2 rounded-full font-mono">
              {formatValidation.checks.length}
            </span>
          </button>

          <button
            type="button"
            onClick={() => setActiveResultTab('risk')}
            className={`pb-2.5 px-3 text-xs font-bold border-b-2 transition-colors flex items-center gap-1.5 ${
              activeResultTab === 'risk'
                ? 'border-[#1B4332] text-[#1B4332]'
                : 'border-transparent text-neutral-500 hover:text-neutral-900'
            }`}
          >
            <AlertTriangle className="w-4 h-4" />
            <span>Preliminary Risk Indicators</span>
            <span
              className={`text-[10px] px-1.5 py-0.2 rounded-full font-mono font-bold ${
                riskAssessment.indicators.length > 0 ? 'bg-amber-100 text-amber-800' : 'bg-emerald-100 text-emerald-800'
              }`}
            >
              {riskAssessment.indicators.length}
            </span>
          </button>
        </div>

        {/* TAB 1: COMMUNITY REPUTATION */}
        {activeResultTab === 'community' && (
          <div className="space-y-6">
            {/* Stats Metrics Strip */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <div className="p-3.5 bg-[#FCFBF7] rounded-xl border border-neutral-200 space-y-0.5">
                <span className="text-[11px] text-rose-800 font-semibold block">Suspicious Reports</span>
                <div className="text-xl font-bold text-rose-950 font-mono tabular-nums">
                  {reputation.suspiciousCount}
                </div>
                <span className="text-[10px] text-neutral-400">Independent accounts</span>
              </div>

              <div className="p-3.5 bg-[#FCFBF7] rounded-xl border border-neutral-200 space-y-0.5">
                <span className="text-[11px] text-amber-800 font-semibold block">Spam Requests</span>
                <div className="text-xl font-bold text-amber-950 font-mono tabular-nums">
                  {reputation.spamCount}
                </div>
                <span className="text-[10px] text-neutral-400">Unsolicited collects</span>
              </div>

              <div className="p-3.5 bg-[#FCFBF7] rounded-xl border border-neutral-200 space-y-0.5">
                <span className="text-[11px] text-emerald-800 font-semibold block">Genuine Experiences</span>
                <div className="text-xl font-bold text-emerald-950 font-mono tabular-nums">
                  {reputation.genuineCount}
                </div>
                <span className="text-[10px] text-neutral-400">Positive feedback</span>
              </div>

              <div className="p-3.5 bg-[#FCFBF7] rounded-xl border border-neutral-200 space-y-0.5">
                <span className="text-[11px] text-neutral-600 font-semibold block">Total Active Reports</span>
                <div className="text-xl font-bold text-neutral-900 font-mono tabular-nums">
                  {reputation.activeCount}
                </div>
                <span className="text-[10px] text-neutral-400">Audited reports</span>
              </div>
            </div>

            {/* Top Reported Reasons */}
            {reputation.topReasons.length > 0 && (
              <div className="p-4 bg-[#FCFBF7] rounded-xl border border-neutral-200 space-y-2 text-xs">
                <div className="font-semibold text-neutral-800 flex items-center justify-between">
                  <span>Main Reasons Reported by Community:</span>
                  {reputation.recentReportDates.length > 0 && (
                    <span className="text-[11px] text-neutral-400 font-normal">
                      Recent activity dates: {reputation.recentReportDates.join(', ')}
                    </span>
                  )}
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {reputation.topReasons.map(tag => (
                    <span
                      key={tag}
                      className="px-2.5 py-1 text-xs font-medium bg-white text-neutral-700 border border-neutral-200 rounded-md"
                    >
                      {tag}
                    </span>
                  ))}
                </div>
              </div>
            )}

            {/* User's own report status */}
            {userExistingReport && (
              <div className="p-4 bg-[#EBF7EE] border border-[#1B4332]/20 rounded-xl space-y-2 text-xs">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <CheckCircle2 className="w-4 h-4 text-[#2D6A4F]" />
                    <span className="font-bold text-[#1B4332]">
                      You have submitted feedback for this UPI ID
                    </span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <button
                      onClick={() => handleOpenReportModal(true)}
                      className="px-2.5 py-1 text-xs font-semibold text-[#1B4332] bg-white border border-[#1B4332]/20 rounded-md hover:bg-neutral-50"
                    >
                      Edit Report
                    </button>
                    <button
                      onClick={() => {
                        if (confirm('Withdraw your report for this UPI ID? It will be removed from community reputation calculations.')) {
                          withdrawUserReport(userExistingReport.id);
                        }
                      }}
                      className="px-2.5 py-1 text-xs font-semibold text-rose-700 bg-white border border-rose-200 rounded-md hover:bg-rose-50"
                    >
                      Withdraw Report
                    </button>
                  </div>
                </div>
                <p className="text-neutral-600">
                  Your feedback is currently categorized as{' '}
                  <strong className="capitalize text-[#191E1D]">{userExistingReport.category}</strong>. You can update your feedback or withdraw it at any time to prevent duplicate reports.
                </p>
              </div>
            )}

            {/* Community Reports Feed */}
            <div className="space-y-3 pt-2">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div>
                  <h3 className="text-sm font-bold text-[#191E1D]">Audited Community Reports Feed</h3>
                  <p className="text-xs text-neutral-500">
                    Feedback submitted by independent CashMind community members
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2 self-start sm:self-auto">
                  <div className="flex items-center gap-1 p-0.5 bg-[#FCFBF7] border border-neutral-200 rounded-lg text-xs">
                    {(['all', 'user', 'demo'] as const).map(s => (
                      <button
                        key={s}
                        onClick={() => setFeedSourceFilter(s)}
                        className={`px-2.5 py-1 text-[11px] font-medium rounded-md transition-colors ${
                          feedSourceFilter === s
                            ? 'bg-[#1B4332] text-white shadow-2xs font-semibold'
                            : 'text-neutral-600 hover:text-neutral-900'
                        }`}
                      >
                        {s === 'all' ? 'All Sources' : s === 'user' ? 'User Reports' : 'Demo Test Data'}
                      </button>
                    ))}
                  </div>

                  <div className="flex items-center gap-1 p-0.5 bg-[#FCFBF7] border border-neutral-200 rounded-lg text-xs">
                    {(['all', 'suspicious', 'spam', 'genuine'] as const).map(f => (
                      <button
                        key={f}
                        onClick={() => setFeedCategoryFilter(f)}
                        className={`px-2.5 py-1 capitalize text-[11px] font-medium rounded-md transition-colors ${
                          feedCategoryFilter === f
                            ? 'bg-[#1B4332] text-white shadow-2xs font-semibold'
                            : 'text-neutral-600 hover:text-neutral-900'
                        }`}
                      >
                        {f}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              {filteredFeed.length === 0 ? (
                <div className="text-center py-8 border border-dashed border-neutral-200 rounded-xl text-neutral-400 text-xs space-y-1">
                  <p>
                    {reputation.activeCount === 0
                      ? 'No community reports are available for this UPI ID yet.'
                      : 'No reports match the selected filters.'}
                  </p>
                  <button
                    onClick={() => handleOpenReportModal(false)}
                    className="text-[#1B4332] font-semibold hover:underline"
                  >
                    Be the first to submit feedback →
                  </button>
                </div>
              ) : (
                <div className="divide-y divide-neutral-100 border border-neutral-200 rounded-xl overflow-hidden bg-white">
                  {filteredFeed.map(report => {
                    const dateLabel = new Date(report.timestamp).toLocaleDateString('en-IN', {
                      month: 'short',
                      day: 'numeric',
                      year: 'numeric',
                    });

                    return (
                      <div key={report.id} className="p-4 space-y-2 hover:bg-[#FCFBF7] transition-colors">
                        <div className="flex items-center justify-between gap-2 text-xs">
                          <div className="flex items-center gap-2">
                            <span className="font-semibold text-neutral-800 font-mono text-[11px]">
                              {report.reporterAnonId}
                            </span>
                            <span className="text-neutral-400">·</span>
                            <span className="text-neutral-500 font-mono">{dateLabel}</span>
                          </div>

                          <div className="flex items-center gap-1.5 flex-wrap">
                            {report.isDemo ? (
                              <span className="text-[10px] font-bold uppercase px-1.5 py-0.5 rounded bg-amber-50 text-amber-800 border border-amber-300">
                                Demo Test Data
                              </span>
                            ) : (
                              <span className="text-[10px] font-bold uppercase px-1.5 py-0.5 rounded bg-emerald-50 text-emerald-800 border border-emerald-300">
                                Real User Report
                              </span>
                            )}

                            <span
                              className={`text-[10px] font-bold uppercase px-2 py-0.5 rounded ${
                                report.category === 'suspicious'
                                  ? 'bg-rose-100 text-rose-800'
                                  : report.category === 'spam'
                                  ? 'bg-amber-100 text-amber-800'
                                  : report.category === 'genuine'
                                  ? 'bg-emerald-100 text-emerald-800'
                                  : 'bg-neutral-100 text-neutral-700'
                              }`}
                            >
                              {report.category}
                            </span>

                            {report.status === 'approved' && (
                              <span className="text-[10px] text-neutral-400 flex items-center gap-0.5">
                                <CheckCircle2 className="w-3 h-3 text-emerald-600" />
                                Audited
                              </span>
                            )}
                          </div>
                        </div>

                        {report.description && (
                          <p className="text-xs text-neutral-700 leading-relaxed">
                            {report.description}
                          </p>
                        )}

                        {report.reasonTags && report.reasonTags.length > 0 && (
                          <div className="flex flex-wrap gap-1 pt-1">
                            {report.reasonTags.map(tag => (
                              <span
                                key={tag}
                                className="text-[10px] bg-[#FCFBF7] text-neutral-600 border border-neutral-200 px-2 py-0.5 rounded"
                              >
                                {tag}
                              </span>
                            ))}
                          </div>
                        )}

                        {report.evidenceNote && (
                          <div className="text-[11px] text-emerald-900 bg-[#EBF7EE] p-2 rounded-lg border border-[#1B4332]/10 flex items-start gap-1.5">
                            <FileCheck className="w-3.5 h-3.5 text-[#2D6A4F] shrink-0 mt-0.5" />
                            <span><strong>Verification note:</strong> {report.evidenceNote}</span>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        )}

        {/* TAB 2: QR FORMAT VALIDATION */}
        {activeResultTab === 'format' && (
          <div className="space-y-4">
            <div className="p-4 bg-[#FCFBF7] rounded-xl border border-neutral-200 space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-[#191E1D] flex items-center gap-1.5">
                  <FileCheck className="w-4 h-4 text-[#1B4332]" />
                  NPCI UPI QR Specification Conformance
                </span>
                <span
                  className={`text-[10px] font-bold px-2 py-0.5 rounded ${
                    formatValidation.isValid ? 'bg-emerald-100 text-emerald-800' : 'bg-amber-100 text-amber-800'
                  }`}
                >
                  {formatValidation.isValid ? 'Format Conforms to Protocol' : 'Structural Non-Conformance'}
                </span>
              </div>
              <p className="text-xs text-neutral-600 leading-relaxed">
                {formatValidation.summary}
              </p>
            </div>

            {/* Format Parameters Table */}
            <div className="overflow-x-auto border border-neutral-200 rounded-xl">
              <table className="w-full text-left text-xs border-collapse">
                <thead>
                  <tr className="bg-[#FCFBF7] border-b border-neutral-200 text-neutral-500 uppercase text-[10px]">
                    <th className="py-2.5 px-3">Parameter / Layer</th>
                    <th className="py-2.5 px-3">Decoded Value</th>
                    <th className="py-2.5 px-3">Status</th>
                    <th className="py-2.5 px-3">Technical Specification Note</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-neutral-100">
                  {formatValidation.checks.map((chk, i) => (
                    <tr key={i} className="hover:bg-[#FCFBF7]">
                      <td className="py-2.5 px-3 font-semibold text-neutral-800">
                        {chk.label}
                        <span className="block font-mono text-[10px] text-neutral-400">{chk.parameter}</span>
                      </td>
                      <td className="py-2.5 px-3 font-mono text-neutral-900 font-medium max-w-xs break-all">
                        {chk.value}
                      </td>
                      <td className="py-2.5 px-3">
                        <span
                          className={`text-[10px] font-bold px-2 py-0.5 rounded uppercase ${
                            chk.status === 'valid'
                              ? 'bg-emerald-100 text-emerald-800'
                              : chk.status === 'warning'
                              ? 'bg-amber-100 text-amber-800'
                              : 'bg-neutral-100 text-neutral-700'
                          }`}
                        >
                          {chk.status}
                        </span>
                      </td>
                      <td className="py-2.5 px-3 text-neutral-600 text-[11px] leading-snug">
                        {chk.note}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="p-3 bg-[#FCFBF7] rounded-xl border border-neutral-200 text-[11px] text-neutral-500">
              *Note: Standard QR protocol compliance confirms that the QR is syntactically valid according to NPCI UPI specifications. It does not certify that the recipient account holder is reputable.
            </div>
          </div>
        )}

        {/* TAB 3: PRELIMINARY RISK INDICATORS */}
        {activeResultTab === 'risk' && (
          <div className="space-y-4">
            {/* Risk Gauge Header */}
            <div className="p-4 bg-[#FCFBF7] rounded-xl border border-neutral-200 space-y-3">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <div className="flex items-center gap-2">
                    <span
                      className={`text-[11px] font-extrabold uppercase px-2.5 py-0.5 rounded ${
                        riskAssessment.level === 'HIGH'
                          ? 'bg-rose-600 text-white'
                          : riskAssessment.level === 'MEDIUM'
                          ? 'bg-amber-600 text-white'
                          : 'bg-emerald-700 text-white'
                      }`}
                    >
                      {riskAssessment.level} PRELIMINARY RISK
                    </span>
                    <span className="font-mono text-xs font-bold text-neutral-700">
                      Score: {riskAssessment.score} / 100
                    </span>
                  </div>
                  <p className="text-xs text-neutral-600 pt-1">
                    {riskAssessment.summary}
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => setIsRulesModalOpen(true)}
                  className="px-3 py-1.5 text-xs font-semibold text-[#1B4332] bg-white border border-[#1B4332]/30 hover:bg-[#EBF7EE] rounded-lg transition-colors flex items-center gap-1.5 shrink-0 self-start sm:self-auto"
                >
                  <SlidersHorizontal className="w-3.5 h-3.5 text-[#2D6A4F]" />
                  <span>Configure Rules ({riskRules.filter(r => r.isEnabled).length} active)</span>
                </button>
              </div>

              {/* Visual Score Meter */}
              <div className="space-y-1">
                <div className="h-2 w-full bg-neutral-200 rounded-full overflow-hidden flex">
                  <div
                    className={`h-full transition-all duration-300 ${
                      riskAssessment.score >= 60
                        ? 'bg-rose-500'
                        : riskAssessment.score >= 25
                        ? 'bg-amber-500'
                        : 'bg-emerald-500'
                    }`}
                    style={{ width: `${Math.max(5, riskAssessment.score)}%` }}
                  />
                </div>
                <div className="flex justify-between text-[10px] text-neutral-400 font-mono">
                  <span>0 (Low Risk)</span>
                  <span>50 (Moderate)</span>
                  <span>100 (High Risk)</span>
                </div>
              </div>

              {/* Recommended Action */}
              <div className="p-3 bg-white rounded-lg border border-neutral-200 text-xs text-neutral-800 space-y-0.5">
                <span className="font-bold text-[#1B4332]">Recommended Pre-Payment Action:</span>
                <p>{riskAssessment.recommendedAction}</p>
              </div>
            </div>

            {/* List of Detected Warning Indicators */}
            <div className="space-y-3">
              <h3 className="text-xs font-bold uppercase tracking-wider text-neutral-600">
                Structural Risk Indicators ({riskAssessment.indicators.length} Detected)
              </h3>

              {riskAssessment.indicators.length === 0 ? (
                <div className="p-5 bg-emerald-50/70 border border-emerald-200 rounded-xl text-xs text-emerald-950 flex items-start gap-3">
                  <CheckCircle2 className="w-5 h-5 text-emerald-700 shrink-0 mt-0.5" />
                  <div className="space-y-1">
                    <span className="font-bold text-emerald-900 block">
                      No Preliminary Risk Indicators Detected
                    </span>
                    <p className="leading-relaxed">
                      None of the {riskRules.filter(r => r.isEnabled).length} active configurable risk rules detected deceptive keywords, locked amounts, obfuscated handles, or missing identity tags.
                    </p>
                    <p className="text-[11px] text-emerald-800">
                      Remember: Clean QR structure does not replace checking community feedback. If this QR is Unverified (0 community reports), remain conscious before confirming high-value payments.
                    </p>
                  </div>
                </div>
              ) : (
                <div className="space-y-2.5">
                  {riskAssessment.indicators.map((ind, i) => (
                    <div
                      key={i}
                      className={`p-4 rounded-xl border flex items-start gap-3 text-xs ${
                        ind.severity === 'high'
                          ? 'bg-rose-50/80 border-rose-300 text-rose-950'
                          : ind.severity === 'medium'
                          ? 'bg-amber-50/80 border-amber-300 text-amber-950'
                          : 'bg-neutral-50 border-neutral-300 text-neutral-800'
                      }`}
                    >
                      <AlertOctagon
                        className={`w-5 h-5 shrink-0 mt-0.5 ${
                          ind.severity === 'high'
                            ? 'text-rose-600'
                            : ind.severity === 'medium'
                            ? 'text-amber-600'
                            : 'text-neutral-500'
                        }`}
                      />
                      <div className="space-y-1">
                        <div className="flex items-center gap-2">
                          <span className="font-bold text-sm">{ind.title}</span>
                          <span
                            className={`text-[10px] font-extrabold uppercase px-2 py-0.2 rounded ${
                              ind.severity === 'high'
                                ? 'bg-rose-600 text-white'
                                : ind.severity === 'medium'
                                ? 'bg-amber-600 text-white'
                                : 'bg-neutral-600 text-white'
                            }`}
                          >
                            {ind.severity} severity
                          </span>
                        </div>
                        <p className="leading-relaxed opacity-90">{ind.description}</p>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}

        {/* Accuracy and Moderation Disclaimers */}
        <div className="p-4 bg-[#FCFBF7] rounded-xl border border-neutral-200 text-xs text-neutral-600 space-y-1">
          <div className="font-semibold text-neutral-800 flex items-center gap-1.5">
            <Info className="w-3.5 h-3.5 text-[#1B4332]" />
            <span>Community Safety Disclaimers & Rules of Evidence</span>
          </div>
          <p className="leading-relaxed text-[11px]">
            CashMind combines user-submitted community feedback with structural QR risk heuristics. It is an independent spending-awareness safeguard, not an official bank verification service. An unverified QR code is never automatically classified as safe. CashMind does not claim an account is fraudulent without reliable evidence. Always verify payment details before authorizing transactions.
          </p>
        </div>
      </div>

      {/* ADMIN MODERATION DASHBOARD */}
      {isAdminMode && (
        <div className="bg-white rounded-2xl border-2 border-amber-300 p-6 shadow-sm space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-neutral-200">
            <div>
              <div className="flex items-center gap-2">
                <span className="text-[10px] font-bold uppercase tracking-wider bg-amber-400 text-amber-950 px-2 py-0.5 rounded">
                  Admin Panel
                </span>
                <h2 className="text-base font-bold text-[#191E1D]">Community Report Moderation Portal</h2>
              </div>
              <p className="text-xs text-neutral-500">
                Review community reports, handle disputed feedback, and inspect moderation audit logs.
              </p>
            </div>

            <div className="flex items-center gap-2">
              <select
                value={adminStatusFilter}
                onChange={e => setAdminStatusFilter(e.target.value)}
                className="px-3 py-1.5 text-xs bg-[#FCFBF7] border border-neutral-300 rounded-lg text-neutral-700"
              >
                <option value="all">All Moderation Statuses</option>
                <option value="pending_review">Pending Review</option>
                <option value="approved">Approved</option>
                <option value="rejected">Rejected</option>
                <option value="disputed">Disputed</option>
              </select>
            </div>
          </div>

          {/* Quick UPI flag toggle */}
          <div className="p-3.5 bg-[#FCFBF7] rounded-xl border border-neutral-200 flex flex-wrap items-center justify-between gap-3 text-xs">
            <div>
              <span className="font-semibold text-neutral-800">
                Target UPI ID: <strong className="font-mono text-[#1B4332]">{activeUpiId}</strong>
              </span>
              <span className="text-neutral-500 ml-2">
                (Current state:{' '}
                {upiIdentities.find(i => normalizeUpiId(i.upiId) === normalizeUpiId(activeUpiId))?.isFlaggedByAdmin
                  ? 'Flagged by Admin'
                  : 'Normal'}
                )
              </span>
            </div>

            <div className="flex items-center gap-2">
              <input
                type="text"
                placeholder="Reason for admin action..."
                value={adminReasonInput}
                onChange={e => setAdminReasonInput(e.target.value)}
                className="px-2.5 py-1 text-xs border border-neutral-300 rounded-md w-48"
              />
              <button
                onClick={() => {
                  const currFlag = upiIdentities.find(
                    i => normalizeUpiId(i.upiId) === normalizeUpiId(activeUpiId)
                  )?.isFlaggedByAdmin;
                  flagUpiIdentity(activeUpiId, !currFlag, adminReasonInput || 'Moderator policy action');
                  setAdminReasonInput('');
                }}
                className="px-3 py-1 text-xs font-semibold bg-amber-600 text-white rounded-md hover:bg-amber-700"
              >
                Toggle Admin Flag
              </button>
            </div>
          </div>

          {/* Moderation table of reports */}
          <div className="overflow-x-auto border border-neutral-200 rounded-xl">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="bg-[#FCFBF7] border-b border-neutral-200 text-neutral-500 uppercase text-[10px]">
                  <th className="py-2.5 px-3">UPI ID</th>
                  <th className="py-2.5 px-3">Category</th>
                  <th className="py-2.5 px-3">Reporter</th>
                  <th className="py-2.5 px-3">Description</th>
                  <th className="py-2.5 px-3">Status</th>
                  <th className="py-2.5 px-3 text-right">Moderator Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-neutral-100">
                {communityReports
                  .filter(r => (adminStatusFilter === 'all' ? true : r.status === adminStatusFilter))
                  .map(rep => (
                    <tr key={rep.id} className="hover:bg-[#FCFBF7]">
                      <td className="py-2.5 px-3 font-mono font-semibold text-neutral-800">
                        {rep.upiId}
                      </td>
                      <td className="py-2.5 px-3">
                        <span className="capitalize">{rep.category}</span>
                      </td>
                      <td className="py-2.5 px-3 text-neutral-500 font-mono text-[11px]">
                        {rep.reporterAnonId}
                      </td>
                      <td className="py-2.5 px-3 max-w-xs truncate text-neutral-700">
                        {rep.description || 'No comment provided'}
                      </td>
                      <td className="py-2.5 px-3">
                        <span
                          className={`text-[10px] font-semibold px-2 py-0.5 rounded ${
                            rep.status === 'approved'
                              ? 'bg-emerald-100 text-emerald-800'
                              : rep.status === 'rejected'
                              ? 'bg-rose-100 text-rose-800'
                              : rep.status === 'disputed'
                              ? 'bg-purple-100 text-purple-800'
                              : 'bg-amber-100 text-amber-800'
                          }`}
                        >
                          {rep.status}
                        </span>
                      </td>
                      <td className="py-2.5 px-3 text-right space-x-1 whitespace-nowrap">
                        {rep.status !== 'approved' && (
                          <button
                            onClick={() => moderateReport(rep.id, 'approved', 'Verified by moderator')}
                            className="px-2 py-0.5 text-[11px] font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200 rounded hover:bg-emerald-100"
                          >
                            Approve
                          </button>
                        )}
                        {rep.status !== 'rejected' && (
                          <button
                            onClick={() => moderateReport(rep.id, 'rejected', 'Abusive / unsupported submission')}
                            className="px-2 py-0.5 text-[11px] font-semibold bg-rose-50 text-rose-700 border border-rose-200 rounded hover:bg-rose-100"
                          >
                            Reject
                          </button>
                        )}
                        {rep.status !== 'disputed' && (
                          <button
                            onClick={() => moderateReport(rep.id, 'disputed', 'Counter-evidence provided')}
                            className="px-2 py-0.5 text-[11px] font-semibold bg-purple-50 text-purple-700 border border-purple-200 rounded hover:bg-purple-100"
                          >
                            Dispute
                          </button>
                        )}
                      </td>
                    </tr>
                  ))}
              </tbody>
            </table>
          </div>

          {/* Moderation Audit Log History */}
          <div className="space-y-2 pt-2">
            <h3 className="text-xs font-bold uppercase tracking-wider text-neutral-600">
              Audit Trail of Moderation Decisions
            </h3>
            <div className="max-h-40 overflow-y-auto border border-neutral-200 rounded-xl divide-y divide-neutral-100 text-[11px]">
              {moderationLogs.map(log => (
                <div key={log.id} className="p-2.5 flex items-center justify-between gap-3 hover:bg-neutral-50">
                  <div className="space-y-0.5">
                    <span className="font-semibold text-neutral-800 font-mono">
                      {log.action.toUpperCase()}
                    </span>{' '}
                    on <span className="font-mono text-[#1B4332]">{log.upiId}</span>
                    <p className="text-neutral-500">{log.reason}</p>
                  </div>
                  <div className="text-right text-neutral-400 font-mono text-[10px] shrink-0">
                    <div>{log.adminName}</div>
                    <div>{new Date(log.timestamp).toLocaleTimeString('en-IN')}</div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* CONFIGURABLE RISK RULES MODAL */}
      {isRulesModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs">
          <div className="w-full max-w-lg bg-white rounded-2xl border border-neutral-200 shadow-2xl overflow-hidden flex flex-col max-h-[90vh]">
            <div className="flex items-center justify-between px-6 py-4 bg-[#1B4332] text-white">
              <div className="flex items-center gap-2">
                <SlidersHorizontal className="w-5 h-5 text-[#74C69D]" />
                <div>
                  <h2 className="text-base font-semibold">Configurable QR Warning Rules</h2>
                  <p className="text-xs text-[#D8F3DC]/80">
                    Customize preliminary risk assessment triggers
                  </p>
                </div>
              </div>
              <button
                onClick={() => setIsRulesModalOpen(false)}
                className="p-1 text-white/80 hover:text-white rounded-md"
              >
                ✕
              </button>
            </div>

            <div className="p-6 overflow-y-auto space-y-4 text-xs">
              <div className="p-3 bg-[#FCFBF7] rounded-xl border border-neutral-200 text-neutral-600 leading-relaxed">
                These rules run directly on scanned QR metadata to identify suspicious patterns even before any community feedback exists.
              </div>

              <div className="space-y-2.5">
                {riskRules.map(rule => (
                  <div
                    key={rule.id}
                    className={`p-3.5 rounded-xl border transition-all flex items-start justify-between gap-3 ${
                      rule.isEnabled ? 'bg-white border-neutral-300' : 'bg-neutral-50/70 border-neutral-200 opacity-60'
                    }`}
                  >
                    <div className="space-y-1">
                      <div className="flex items-center gap-2">
                        <span className="font-bold text-xs text-[#191E1D]">{rule.name}</span>
                        <span
                          className={`text-[9px] font-extrabold uppercase px-1.5 py-0.2 rounded ${
                            rule.severity === 'high'
                              ? 'bg-rose-100 text-rose-800'
                              : rule.severity === 'medium'
                              ? 'bg-amber-100 text-amber-800'
                              : 'bg-neutral-200 text-neutral-700'
                          }`}
                        >
                          {rule.severity}
                        </span>
                      </div>
                      <p className="text-[11px] text-neutral-500 leading-normal">{rule.description}</p>
                    </div>

                    <button
                      type="button"
                      onClick={() => toggleRiskRule(rule.id)}
                      className={`relative inline-flex h-5 w-9 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none ${
                        rule.isEnabled ? 'bg-[#1B4332]' : 'bg-neutral-300'
                      }`}
                    >
                      <span
                        className={`pointer-events-none inline-block h-4 w-4 transform rounded-full bg-white shadow ring-0 transition duration-200 ease-in-out ${
                          rule.isEnabled ? 'translate-x-4' : 'translate-x-0'
                        }`}
                      />
                    </button>
                  </div>
                ))}
              </div>

              <div className="flex items-center justify-between pt-3 border-t border-neutral-200">
                <button
                  type="button"
                  onClick={() => resetRiskRules()}
                  className="text-xs font-semibold text-rose-700 hover:underline"
                >
                  Reset to Defaults
                </button>
                <button
                  type="button"
                  onClick={() => setIsRulesModalOpen(false)}
                  className="px-4 py-2 font-semibold text-white bg-[#1B4332] hover:bg-[#2D6A4F] rounded-lg shadow-xs"
                >
                  Done
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* SHARE EXPERIENCE / COMMUNITY REPORT MODAL */}
      {isReportModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs">
          <div className="w-full max-w-lg bg-white rounded-2xl border border-neutral-200 shadow-2xl overflow-hidden flex flex-col max-h-[90vh]">
            <div className="flex items-center justify-between px-6 py-4 bg-[#1B4332] text-white">
              <div>
                <h2 className="text-base font-semibold">
                  {editingReportId ? 'Update Your Community Report' : 'Share Your Experience'}
                </h2>
                <p className="text-xs text-[#D8F3DC]/80 font-mono truncate max-w-xs">
                  Target: {activeUpiId}
                </p>
              </div>
              <button
                onClick={() => setIsReportModalOpen(false)}
                className="p-1 text-white/80 hover:text-white rounded-md"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleSubmitReport} className="p-6 overflow-y-auto space-y-4 text-xs">
              {reportFeedbackMsg && (
                <div
                  className={`p-3 rounded-xl border ${
                    reportFeedbackMsg.type === 'success'
                      ? 'bg-[#EBF7EE] border-[#1B4332]/20 text-[#1B4332]'
                      : 'bg-rose-50 border-rose-200 text-rose-800'
                  }`}
                >
                  {reportFeedbackMsg.text}
                </div>
              )}

              {/* Feedback Options (Requested in Prompt) */}
              <div className="space-y-1.5">
                <label className="block font-semibold text-neutral-700 uppercase">
                  Have you interacted with this UPI ID before?
                </label>
                <div className="grid grid-cols-2 gap-2">
                  {[
                    { id: 'suspicious', label: 'Suspicious activity', desc: 'Possible scam, fake QR, phishing' },
                    { id: 'spam', label: 'Spam or unwanted request', desc: 'Unsolicited collect demands' },
                    { id: 'genuine', label: 'Genuine experience', desc: 'Legitimate merchant transaction' },
                    { id: 'not_sure', label: 'Not sure', desc: 'Unclear or temporary kiosk' },
                  ].map(cat => (
                    <button
                      type="button"
                      key={cat.id}
                      onClick={() => setReportCategory(cat.id as ReportCategory)}
                      className={`p-2.5 rounded-xl border text-left transition-colors ${
                        reportCategory === cat.id
                          ? 'bg-[#EBF7EE] border-[#1B4332] ring-1 ring-[#1B4332] font-semibold text-[#1B4332]'
                          : 'bg-[#FCFBF7] border-neutral-200 text-neutral-700 hover:bg-neutral-50'
                      }`}
                    >
                      <div className="font-bold text-xs">{cat.label}</div>
                      <div className="text-[10px] text-neutral-500 pt-0.5">{cat.desc}</div>
                    </button>
                  ))}
                </div>
              </div>

              {/* Reason tags selector */}
              <div className="space-y-1.5">
                <label className="block font-semibold text-neutral-700 uppercase">
                  Specific Reasons (Select all that apply)
                </label>
                <div className="flex flex-wrap gap-1.5">
                  {COMMON_TAGS[reportCategory].map(tag => {
                    const isSelected = reportTags.includes(tag);
                    return (
                      <button
                        type="button"
                        key={tag}
                        onClick={() => toggleTag(tag)}
                        className={`px-2.5 py-1 text-xs rounded-lg border transition-colors ${
                          isSelected
                            ? 'bg-[#1B4332] text-white border-[#1B4332] font-semibold'
                            : 'bg-[#FCFBF7] text-neutral-700 border-neutral-200 hover:border-neutral-300'
                        }`}
                      >
                        {tag}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Description */}
              <div className="space-y-1.5">
                <label htmlFor="report-desc" className="block font-semibold text-neutral-700 uppercase">
                  Details / Context (Optional)
                </label>
                <textarea
                  id="report-desc"
                  rows={3}
                  value={reportDescription}
                  onChange={e => setReportDescription(e.target.value)}
                  placeholder="Describe where you saw this QR or how this recipient contacted you..."
                  className="w-full px-3 py-2 border border-neutral-300 rounded-xl focus:outline-none focus:ring-1 focus:ring-[#1B4332]"
                />
              </div>

              {/* Evidence note */}
              <div className="space-y-1.5">
                <label htmlFor="evidence-note" className="block font-semibold text-neutral-700 uppercase">
                  Evidence / Verification Note (Optional)
                </label>
                <input
                  id="evidence-note"
                  type="text"
                  value={evidenceNote}
                  onChange={e => setEvidenceNote(e.target.value)}
                  placeholder="e.g. Attendant verified physical paper sticker overlay, SMS collect ID"
                  className="w-full px-3 py-2 border border-neutral-300 rounded-xl focus:outline-none focus:ring-1 focus:ring-[#1B4332]"
                />
              </div>

              {/* Privacy Reassurance Note */}
              <div className="p-3 bg-[#FCFBF7] rounded-xl border border-neutral-200 text-neutral-500 text-[11px] flex items-center gap-2">
                <Lock className="w-3.5 h-3.5 text-[#1B4332] shrink-0" />
                <span>
                  Your report is displayed anonymously as <strong>Community Member</strong>. Reporter identity is never publicly exposed.
                </span>
              </div>

              <div className="flex items-center justify-end gap-3 pt-2 border-t border-neutral-200">
                <button
                  type="button"
                  onClick={() => setIsReportModalOpen(false)}
                  className="px-4 py-2 font-semibold text-neutral-700 hover:bg-neutral-100 rounded-lg"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 font-semibold text-white bg-[#1B4332] hover:bg-[#2D6A4F] rounded-lg shadow-xs"
                >
                  {editingReportId ? 'Save Changes' : 'Submit Community Report'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
