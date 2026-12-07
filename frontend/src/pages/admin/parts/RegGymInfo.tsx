import { Check, Phone, RefreshCw, Upload, X } from 'lucide-react';
import { useAdmin } from '../AdminContext';

export default function RegGymInfo() {
  const {
    gyms,
    regName,
    regNameMr,
    setRegNameMr,
    regNameHi,
    setRegNameHi,
    regShortName,
    setRegShortName,
    regSlug,
    setRegSlug,
    setSlugManualOverride,
    slugChecking,
    slugAvailable,
    slugSuggestion,
    regLogoBase64,
    setRegLogoBase64,
    regPhone,
    setRegPhone,
    regEmail,
    setRegEmail,
    regAddress,
    setRegAddress,
    regLanguage,
    setRegLanguage,
    generateSlugFromName,
    handleGymNameChange,
    handleLogoFileChange,
  } = useAdmin();
  return (
    <>
      <div className="space-y-4">
        <div className="flex items-center gap-2 pb-2 border-b border-gym">
          <div className="w-6 h-6 rounded-full bg-gym-red text-white text-xs font-extrabold flex items-center justify-center">A</div>
          <h4 className="text-xs font-bold text-gym-primary">Section A — Gym Information</h4>
        </div>

        {/* Multilingual Names */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div>
            <label className="block text-xs font-semibold text-gym-primary mb-1">Gym Name (English) *</label>
            <input
              type="text"
              required
              placeholder="e.g. Iron Forge Fitness"
              value={regName}
              onChange={(e) => handleGymNameChange(e.target.value)}
              className="w-full px-3 py-2 bg-gym-main border border-gym rounded-xl text-xs text-gym-primary"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-gym-secondary mb-1">Gym Name (Marathi)</label>
            <input
              type="text"
              placeholder="उदा. आयर्न फोर्ज फिटनेस"
              value={regNameMr}
              onChange={(e) => setRegNameMr(e.target.value)}
              className="w-full px-3 py-2 bg-gym-main border border-gym rounded-xl text-xs text-gym-primary"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-gym-secondary mb-1">Gym Name (Hindi)</label>
            <input
              type="text"
              placeholder="उदा. आयरन फोर्ज फिटनेस"
              value={regNameHi}
              onChange={(e) => setRegNameHi(e.target.value)}
              className="w-full px-3 py-2 bg-gym-main border border-gym rounded-xl text-xs text-gym-primary"
            />
          </div>
        </div>

        {/* Short Name & URL Slug with Live Check */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-semibold text-gym-secondary mb-1">Short Name / Brand Code</label>
            <input
              type="text"
              placeholder="e.g. IFF-PUNE"
              value={regShortName}
              onChange={(e) => setRegShortName(e.target.value)}
              className="w-full px-3 py-2 bg-gym-main border border-gym rounded-xl text-xs text-gym-primary"
            />
          </div>

          <div>
            <div className="flex items-center justify-between mb-1">
              <label className="text-xs font-semibold text-gym-primary">Unique URL Slug *</label>
              {slugChecking ? (
                <span className="text-[10px] text-gym-muted flex items-center gap-1 font-mono">
                  <RefreshCw className="w-2.5 h-2.5 animate-spin" /> checking...
                </span>
              ) : slugAvailable === true ? (
                <span className="text-[10px] font-bold text-emerald-500 flex items-center gap-1">
                  <Check className="w-3 h-3" /> available
                </span>
              ) : slugAvailable === false ? (
                <span className="text-[10px] font-bold text-rose-500 flex items-center gap-1">
                  <X className="w-3 h-3" /> taken
                </span>
              ) : null}
            </div>

            <div className="relative">
              <span className="absolute left-3 top-2 text-xs font-mono text-gym-muted">/gyms/</span>
              <input
                type="text"
                required
                value={regSlug}
                onChange={(e) => {
                  setSlugManualOverride(true);
                  setRegSlug(generateSlugFromName(e.target.value));
                }}
                placeholder="iron-forge-fitness"
                className={`w-full pl-16 pr-3 py-2 bg-gym-main border rounded-xl text-xs font-mono text-gym-primary ${
                  slugAvailable === false ? 'border-rose-500' : slugAvailable === true ? 'border-emerald-500' : 'border-gym'
                }`}
              />
            </div>

            {slugAvailable === false && slugSuggestion && (
              <div className="mt-1 text-[11px] text-gym-secondary flex items-center gap-1.5">
                <span>Suggestion:</span>
                <button
                  type="button"
                  onClick={() => {
                    setRegSlug(slugSuggestion);
                    setSlugManualOverride(true);
                  }}
                  className="font-mono text-gym-red font-bold underline hover:opacity-80 cursor-pointer"
                >
                  {slugSuggestion}
                </button>
              </div>
            )}
          </div>
        </div>

        {/* Logo Upload, Phone, Email & Language */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2">
          {/* Logo Upload */}
          <div>
            <label className="block text-xs font-semibold text-gym-primary mb-1">Gym Logo (Upload)</label>
            <div className="flex items-center gap-3">
              {regLogoBase64 ? (
                <div className="relative w-14 h-14 rounded-xl border border-gym overflow-hidden shrink-0 group">
                  <img src={regLogoBase64} alt="Logo preview" className="w-full h-full object-cover" />
                  <button
                    type="button"
                    onClick={() => setRegLogoBase64(null)}
                    className="absolute inset-0 bg-black/60 text-white flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              ) : (
                <div className="w-14 h-14 rounded-xl bg-gym-main border border-dashed border-gym flex items-center justify-center text-gym-muted shrink-0">
                  <Upload className="w-5 h-5" />
                </div>
              )}

              <div className="flex-1">
                <input type="file" accept="image/*" onChange={handleLogoFileChange} id="logo-upload-input" className="hidden" />
                <label
                  htmlFor="logo-upload-input"
                  className="inline-block px-3 py-1.5 rounded-lg bg-gym-main border border-gym text-xs font-semibold text-gym-primary hover:bg-gym-card transition-colors cursor-pointer"
                >
                  {regLogoBase64 ? 'Change Logo' : 'Select Image File'}
                </label>
                <p className="text-[10px] text-gym-muted mt-1">PNG, JPG or SVG up to 2MB</p>
              </div>
            </div>
          </div>

          {/* Primary Phone */}
          <div>
            <label className="block text-xs font-semibold text-gym-primary mb-1">Primary Contact Number *</label>
            <input
              type="text"
              required
              placeholder="9820011223"
              value={regPhone}
              onChange={(e) => setRegPhone(e.target.value)}
              className="w-full px-3 py-2 bg-gym-main border border-gym rounded-xl text-xs text-gym-primary tabular-nums"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div>
            <label className="block text-xs font-semibold text-gym-secondary mb-1">Gym Email</label>
            <input
              type="email"
              placeholder="info@ironforge.in"
              value={regEmail}
              onChange={(e) => setRegEmail(e.target.value)}
              className="w-full px-3 py-2 bg-gym-main border border-gym rounded-xl text-xs text-gym-primary"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-gym-secondary mb-1">Gym Address / City</label>
            <input
              type="text"
              placeholder="FC Road, Pune"
              value={regAddress}
              onChange={(e) => setRegAddress(e.target.value)}
              className="w-full px-3 py-2 bg-gym-main border border-gym rounded-xl text-xs text-gym-primary"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-gym-primary mb-1">Default Language</label>
            <select
              value={regLanguage}
              onChange={(e) => setRegLanguage(e.target.value as any)}
              className="w-full px-3 py-2 bg-gym-main border border-gym rounded-xl text-xs text-gym-primary"
            >
              <option value="en">English (Default)</option>
              <option value="mr">मराठी (Marathi)</option>
              <option value="hi">हिन्दी (Hindi)</option>
            </select>
          </div>
        </div>
      </div>
    </>
  );
}
