import { Dumbbell, Printer, X } from 'lucide-react';
import { QRCodeSVG } from 'qrcode.react';
import type { UserInfo } from '../../context/AuthContext';

export interface PosterQr {
  code: string;
  name: string;
  token: string;
  branch?: { name: string; address?: string; city?: string; phone?: string };
}

export interface PosterPrintProps {
  selectedQr: PosterQr;
  user: UserInfo | null;
  publicUrl: string;
  posterLanguage: 'all' | 'mr' | 'hi' | 'en';
  setPosterLanguage: (l: 'all' | 'mr' | 'hi' | 'en') => void;
  posterFormat: 'a4' | 'a5';
  setPosterFormat: (f: 'a4' | 'a5') => void;
  setPosterModalOpen: (open: boolean) => void;
  printPoster: () => void;
}

/** Printable A4/A5 self check-in poster. Moved unchanged from Attendance.tsx (it prints well). */
export default function PosterPrint({
  selectedQr,
  user,
  publicUrl,
  posterLanguage,
  setPosterLanguage,
  posterFormat,
  setPosterFormat,
  setPosterModalOpen,
  printPoster,
}: PosterPrintProps) {
  return (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 dark:bg-slate-950/80 backdrop-blur-md overflow-y-auto">
          {/* Print container with screen controls */}
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-[1.25rem] max-w-2xl w-full shadow-[var(--ak-shadow-card)] overflow-hidden flex flex-col my-auto max-h-[92vh]">
            {/* Modal Screen-only Toolbar */}
            <div className="p-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between bg-white/95 dark:bg-slate-950/90 print:hidden">
              <div className="flex items-center gap-3">
                <Printer className="w-5 h-5 text-emerald-600 dark:text-emerald-400" />
                <div>
                  <h3 className="font-bold text-slate-900 dark:text-white text-sm">
                    Printable A4 QR Attendance Poster
                  </h3>
                  <p className="text-[13px] text-slate-500 dark:text-slate-400">
                    High contrast, print-ready design for entrance doors and front desks
                  </p>
                </div>
              </div>

              {/* Poster Language Switcher */}
              <div className="flex items-center gap-1 bg-white dark:bg-slate-900 p-0.5 rounded-lg border border-slate-200 dark:border-slate-800 text-xs">
                <button
                  onClick={() => setPosterLanguage('all')}
                  className={`px-2 py-1 rounded font-medium transition cursor-pointer ${
                    posterLanguage === 'all' ? 'bg-ak-ink text-ak-chalk font-bold' : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  All (3-in-1)
                </button>
                <button
                  onClick={() => setPosterLanguage('en')}
                  className={`px-2 py-1 rounded font-medium transition cursor-pointer ${
                    posterLanguage === 'en' ? 'bg-ak-ink text-ak-chalk font-bold' : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  EN
                </button>
                <button
                  onClick={() => setPosterLanguage('mr')}
                  className={`px-2 py-1 rounded font-medium transition cursor-pointer ${
                    posterLanguage === 'mr' ? 'bg-ak-ink text-ak-chalk font-bold' : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  मराठी
                </button>
                <button
                  onClick={() => setPosterLanguage('hi')}
                  className={`px-2 py-1 rounded font-medium transition cursor-pointer ${
                    posterLanguage === 'hi' ? 'bg-ak-ink text-ak-chalk font-bold' : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  हिंदी
                </button>
              </div>

              {/* Format Toggle A4 / A5 */}
              <div className="flex items-center gap-1 bg-white dark:bg-slate-900 p-0.5 rounded-lg border border-slate-200 dark:border-slate-800 text-xs">
                <button
                  onClick={() => setPosterFormat('a4')}
                  className={`px-2.5 py-1 rounded font-bold transition cursor-pointer ${
                    posterFormat === 'a4' ? 'bg-slate-200 dark:bg-slate-700 text-slate-900 dark:text-white' : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  A4
                </button>
                <button
                  onClick={() => setPosterFormat('a5')}
                  className={`px-2.5 py-1 rounded font-bold transition cursor-pointer ${
                    posterFormat === 'a5' ? 'bg-slate-200 dark:bg-slate-700 text-slate-900 dark:text-white' : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  A5
                </button>
              </div>

              <div className="flex items-center gap-2">
                <button
                  onClick={printPoster}
                  className="px-4 py-2 bg-ak-red-solid hover:bg-ak-red-hover text-white font-bold rounded-xl text-xs flex items-center gap-1.5 transition cursor-pointer shadow-[var(--ak-shadow-card)]"
                >
                  <Printer className="w-4 h-4" />
                  <span>Print ({posterFormat.toUpperCase()})</span>
                </button>
                <button
                  onClick={() => setPosterModalOpen(false)}
                  className="p-2 text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white rounded-lg hover:bg-slate-200 dark:hover:bg-slate-800 transition cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>

            {/* The Print Area (Clean white background for sharp printer output) */}
            <div className="p-6 md:p-10 overflow-y-auto bg-slate-50 dark:bg-slate-950 flex justify-center print:p-0 print:bg-white print:overflow-visible">
              <div
                id="printable-poster"
                className={`w-full ${
                  posterFormat === 'a4' ? 'max-w-[520px]' : 'max-w-[420px]'
                } bg-white text-slate-900 rounded-2xl p-8 border-2 border-slate-200 shadow-[var(--ak-shadow-card)] flex flex-col justify-between items-center text-center print:border-none print:shadow-none print:rounded-none print:max-w-none print:w-full print:p-8`}
                style={{ minHeight: posterFormat === 'a4' ? '700px' : '580px' }}
              >
                {/* Gym Logo & Header */}
                <div className="space-y-2 mb-4 w-full">
                  <div className="flex items-center justify-center gap-3">
                    <div className="w-12 h-12 rounded-2xl bg-slate-900 flex items-center justify-center font-extrabold text-emerald-400 text-xl shadow-[var(--ak-shadow-card)]">
                      <Dumbbell className="w-7 h-7 text-emerald-400" />
                    </div>
                    <div className="text-left">
                      <h1 className="text-2xl font-extrabold text-slate-900 tracking-tight leading-tight">
                        {user?.gym?.name || 'GYMOS FITNESS'}
                      </h1>
                      <p className="text-xs font-bold text-emerald-600">
                        {selectedQr.branch?.name || 'Main Branch'}
                      </p>
                    </div>
                  </div>
                  {selectedQr.branch?.address && (
                    <p className="text-[13px] text-slate-500 font-medium pt-1 border-t border-slate-100">
                      📍 {selectedQr.branch.address}, {selectedQr.branch.city}
                    </p>
                  )}
                </div>

                {/* Banner Call To Action */}
                <div className="my-3 space-y-1.5 w-full bg-slate-900 text-white py-3.5 px-4 rounded-xl shadow-[var(--ak-shadow-card)]">
                  {(posterLanguage === 'all' || posterLanguage === 'en') && (
                    <div>
                      <h2 className="text-base font-extrabold text-white">
                        SCAN TO CHECK IN
                      </h2>
                      <p className="text-[13px] text-slate-300 font-bold">
                        Existing Members | Visitors
                      </p>
                    </div>
                  )}
                  {(posterLanguage === 'all' || posterLanguage === 'mr') && (
                    <div className="pt-0.5">
                      <h2 className="text-base font-extrabold text-emerald-400">
                        हजेरी व वन-डे पाससाठी स्कॅन करा
                      </h2>
                      <p className="text-[13px] text-slate-300 font-semibold">
                        विद्यमान सदस्य | व्हिजिटर्स
                      </p>
                    </div>
                  )}
                  {(posterLanguage === 'all' || posterLanguage === 'hi') && (
                    <div className="pt-0.5">
                      <h3 className="text-sm font-bold text-slate-200">
                        उपस्थिति और वन-डे पास के लिए स्कैन करें
                      </h3>
                      <p className="text-[13px] text-slate-300 font-semibold">
                        मौजूदा सदस्य | विजिटर्स
                      </p>
                    </div>
                  )}
                </div>

                {/* High-Resolution Vector QR Code */}
                <div className="my-4 p-5 bg-white border-4 border-slate-900 rounded-[1.25rem] shadow-inner relative flex items-center justify-center">
                  {/* Decorative Scan Target Corners */}
                  <div className="absolute top-2 left-2 w-4 h-4 border-t-4 border-l-4 border-emerald-500" />
                  <div className="absolute top-2 right-2 w-4 h-4 border-t-4 border-r-4 border-emerald-500" />
                  <div className="absolute bottom-2 left-2 w-4 h-4 border-b-4 border-l-4 border-emerald-500" />
                  <div className="absolute bottom-2 right-2 w-4 h-4 border-b-4 border-r-4 border-emerald-500" />

                  <QRCodeSVG
                    value={publicUrl}
                    size={posterFormat === 'a4' ? 220 : 180}
                    level="H"
                    marginSize={1}
                  />
                </div>

                {/* 3 Simple Instructions */}
                <div className="grid grid-cols-3 gap-2 w-full my-3 text-center">
                  <div className="p-2 bg-slate-50 rounded-xl border border-slate-200/80">
                    <span className="text-base block mb-0.5">📷</span>
                    <span className="text-[13px] font-bold text-slate-900 block">1. Open Camera</span>
                    <span className="text-[13px] text-slate-500 block">कॅमेरा उघडा</span>
                  </div>
                  <div className="p-2 bg-slate-50 rounded-xl border border-slate-200/80">
                    <span className="text-base block mb-0.5">📲</span>
                    <span className="text-[13px] font-bold text-slate-900 block">2. Scan QR</span>
                    <span className="text-[13px] text-slate-500 block">स्कॅन करा</span>
                  </div>
                  <div className="p-2 bg-slate-50 rounded-xl border border-slate-200/80">
                    <span className="text-base block mb-0.5">✅</span>
                    <span className="text-[13px] font-bold text-slate-900 block">3. Member / Pass</span>
                    <span className="text-[13px] text-slate-500 block">हजेरी / पास</span>
                  </div>
                </div>

                {/* Footer notes */}
                <div className="pt-3 border-t border-slate-200 w-full text-center space-y-1">
                  <p className="text-[13px] font-semibold text-slate-600">
                    Scan with your phone camera • Works on Android & iPhone • No app required
                  </p>
                  <p className="text-[13px] text-slate-400 font-mono">
                    Facility Code: {selectedQr.code} • Powered by GymOS
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>
  );
}
