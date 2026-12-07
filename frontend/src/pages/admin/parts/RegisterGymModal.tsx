import RegGymInfo from './RegGymInfo';
import RegOwnerPlan from './RegOwnerPlan';
import { Building2, Check, RefreshCw, X } from 'lucide-react';
import { useAdmin } from '../AdminContext';

export default function RegisterGymModal() {
  const { t, isSubmitting, registerModalOpen, setRegisterModalOpen, handleRegisterGym } = useAdmin();
  return (
    <>
      {registerModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-xs flex items-center justify-center p-3 sm:p-6 overflow-y-auto">
          <div className="bg-gym-card border border-gym rounded-[1.25rem] w-full max-w-3xl shadow-[var(--ak-shadow-card)] overflow-hidden my-8 animate-in fade-in zoom-in-95 duration-200">
            {/* Modal Header */}
            <div className="p-5 sm:p-6 bg-gym-main border-b border-gym flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-gym-red text-white flex items-center justify-center font-bold shadow-gym-red">
                  <Building2 className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-base font-extrabold text-gym-primary">Register New Gym Partner</h3>
                  <p className="text-xs text-gym-secondary">Create company profile, owner credentials & configure SaaS licensing</p>
                </div>
              </div>

              <button
                onClick={() => setRegisterModalOpen(false)}
                className="p-2 rounded-xl bg-gym-card border border-gym text-gym-muted hover:text-gym-primary cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Modal Form */}
            <form onSubmit={handleRegisterGym} className="p-5 sm:p-6 space-y-6 max-h-[80vh] overflow-y-auto">
              {/* --------------------------------------------------- */}
              {/* SECTION A: GYM INFORMATION                          */}
              {/* --------------------------------------------------- */}
              <RegGymInfo />
              <RegOwnerPlan />

              {/* Modal Footer Actions */}
              <div className="pt-4 border-t border-gym flex items-center justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setRegisterModalOpen(false)}
                  className="px-4 py-2.5 rounded-xl bg-gym-main border border-gym hover:bg-gym-card text-gym-secondary text-xs font-semibold cursor-pointer"
                >
                  Cancel
                </button>

                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="px-6 py-2.5 rounded-xl bg-gym-red hover:opacity-90 text-white text-xs font-bold transition-all shadow-gym-red disabled:opacity-50 cursor-pointer flex items-center gap-2"
                >
                  {isSubmitting ? (
                    <>
                      <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                      <span>Registering Gym...</span>
                    </>
                  ) : (
                    <>
                      <Check className="w-4 h-4" />
                      <span>Register Gym</span>
                    </>
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </>
  );
}
