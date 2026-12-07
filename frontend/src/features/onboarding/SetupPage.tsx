import { useEffect, useRef, useState, type ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { Navigate, useNavigate } from "react-router-dom";
import { Camera, FlaskConical, Upload, UserPlus } from "lucide-react";
import api, { errorMessage } from "../../api/client";
import { Button, Field, StepHeader } from "../../components/ui";
import { toast } from "../../components/feedback/feedbackStore";
import { useAuth } from "../../context/AuthContext";
import { fileToSmallDataUrl } from "../../lib/imageData";
import { PlanStep, READY_PLANS, usePlanName, type DraftPlan } from "./PlanStep";
import { markSetupSeen } from "./useFirstRun";

type Existing = { id: number; name: string; price: number };
const UPI_RE = /^[a-zA-Z0-9.\-_]{2,256}@[a-zA-Z][a-zA-Z0-9]{1,64}$/;

/** First run for a new gym: name + logo → price plans → UPI, then how to add members. */
export default function SetupPage() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { user, refreshMe } = useAuth();
  const planName = usePlanName();
  const fileRef = useRef<HTMLInputElement>(null);

  const [step, setStep] = useState(1);
  const [gymName, setGymName] = useState("");
  const [logo, setLogo] = useState<string | null>(null);
  const [plans, setPlans] = useState<DraftPlan[]>(READY_PLANS);
  const [existing, setExisting] = useState<Existing[]>([]);
  const [upi, setUpi] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    markSetupSeen();
    api.get("/settings").then(
      (r) => {
        setGymName(r.data?.gym?.name ?? "");
        setUpi(r.data?.settings?.upi_id ?? "");
      },
      () => undefined,
    );
    api.get("/membership-plans").then(
      (r) => {
        const d = r.data;
        const list = (
          Array.isArray(d) ? d : (d?.data ?? d?.plans ?? [])
        ) as Existing[];
        setExisting(
          list.map((p) => ({ id: p.id, name: p.name, price: Number(p.price) })),
        );
      },
      () => undefined,
    );
  }, []);

  const save = async (fn: () => Promise<void>, next: number) => {
    setBusy(true);
    try {
      await fn();
      setStep(next);
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  const saveGym = () =>
    save(async () => {
      if (gymName.trim()) await api.put("/settings", { name: gymName.trim() });
      if (logo) await api.post("/settings/logo", { image: logo });
      void refreshMe?.();
    }, 2);

  const savePlans = () =>
    save(async () => {
      if (existing.length) return;
      for (const p of plans.filter((x) => x.on)) {
        const category =
          p.days >= 365
            ? "annual"
            : p.days >= 180
              ? "half_yearly"
              : p.days >= 90
                ? "quarterly"
                : "monthly";
        await api.post("/membership-plans", {
          name: planName(p.key),
          duration_days: p.days,
          price: p.price,
          category,
          is_active: true,
        });
      }
    }, 3);

  const finishSettings = (patch: Record<string, unknown>) =>
    api.put("/settings", { settings: { setup_done: true, ...patch } });

  const saveUpi = () =>
    save(async () => {
      const v = upi.trim();
      await finishSettings(v ? { upi_id: v } : {});
    }, 4);

  const addSample = async () => {
    setBusy(true);
    try {
      await api.post("/member-imports/sample");
      toast.success(
        t(
          "setup.sampleAdded",
          "Sample members added. Remove them any time from the top of the home screen.",
        ),
      );
      navigate("/", { replace: true });
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  const later = async () => {
    try {
      await finishSettings({});
    } catch {
      /* setup can be skipped even offline; it is remembered for this session */
    }
    navigate("/", { replace: true });
  };

  const titles = [
    t("setup.s1", "Your gym"),
    t("setup.s2", "Your fees"),
    t("setup.s3", "Take payment by UPI"),
    t("setup.s4", "Add your members"),
  ];
  if (user && user.role !== "gym_owner") return <Navigate to="/" replace />;
  const upiBad = upi.trim() !== "" && !UPI_RE.test(upi.trim());

  return (
    <div className="min-h-dvh bg-ak-bg">
      <div className="w-full max-w-lg mx-auto px-4 py-6 space-y-5">
        <StepHeader
          step={step}
          total={4}
          title={titles[step - 1]}
          onBack={step > 1 && step < 4 ? () => setStep(step - 1) : undefined}
        />

        {step === 1 && (
          <div className="space-y-4">
            <Field
              label={t("setup.gymName", "Gym name")}
              value={gymName}
              onChange={(e) => setGymName(e.target.value)}
              maxLength={150}
            />
            <div className="flex items-center gap-4">
              <div className="w-20 h-20 rounded-2xl bg-ak-sunken border border-ak-line grid place-items-center overflow-hidden">
                {logo ? (
                  <img
                    src={logo}
                    alt=""
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <Camera className="w-7 h-7 text-ak-muted" aria-hidden />
                )}
              </div>
              <input
                ref={fileRef}
                type="file"
                accept="image/*"
                className="hidden"
                onChange={async (e) => {
                  const f = e.target.files?.[0];
                  if (f) setLogo(await fileToSmallDataUrl(f, 320));
                  e.target.value = "";
                }}
              />
              <Button
                variant="secondary"
                onClick={() => fileRef.current?.click()}
              >
                {logo
                  ? t("setup.changeLogo", "Change logo")
                  : t("setup.addLogo", "Add logo (optional)")}
              </Button>
            </div>
            <Button
              fullWidth
              size="lg"
              loading={busy}
              disabled={!gymName.trim()}
              onClick={saveGym}
            >
              {t("setup.next", "Next")}
            </Button>
          </div>
        )}

        {step === 2 && (
          <div className="space-y-4">
            <PlanStep plans={plans} existing={existing} onChange={setPlans} />
            <Button
              fullWidth
              size="lg"
              loading={busy}
              disabled={!existing.length && !plans.some((p) => p.on)}
              onClick={savePlans}
            >
              {existing.length
                ? t("setup.next", "Next")
                : t("setup.usePlans", "Use these fees")}
            </Button>
          </div>
        )}

        {step === 3 && (
          <div className="space-y-4">
            <p className="ak-body text-ak-muted">
              {t(
                "setup.upiHelp",
                "Members can pay you straight to this UPI id by scanning a QR. You can add it later too.",
              )}
            </p>
            <Field
              label={t("setup.upiId", "UPI id")}
              value={upi}
              onChange={(e) => setUpi(e.target.value)}
              placeholder="mygym@okaxis"
              autoCapitalize="none"
              autoCorrect="off"
              error={
                upiBad
                  ? t("setup.upiBad", "Looks wrong. It is like name@bank")
                  : undefined
              }
            />
            <Button
              fullWidth
              size="lg"
              loading={busy}
              disabled={upiBad}
              onClick={saveUpi}
            >
              {upi.trim()
                ? t("setup.next", "Next")
                : t("setup.skip", "Skip for now")}
            </Button>
          </div>
        )}

        {step === 4 && (
          <div className="space-y-3">
            <p className="ak-body text-ak-muted">
              {t("setup.addHelp", "All set! How do you want to start?")}
            </p>
            <Choice
              icon={<Upload className="w-6 h-6" aria-hidden />}
              title={t("setup.optImport", "Bring members from my register")}
              text={t(
                "setup.optImportText",
                "Paste from Excel or pick a CSV file",
              )}
              onClick={() => navigate("/members/import", { replace: true })}
            />
            <Choice
              icon={<UserPlus className="w-6 h-6" aria-hidden />}
              title={t("setup.optAdd", "Add one member")}
              text={t("setup.optAddText", "Type name, phone and fee")}
              onClick={() => navigate("/members?action=new", { replace: true })}
            />
            <Choice
              icon={<FlaskConical className="w-6 h-6" aria-hidden />}
              title={t("setup.optSample", "Try with sample data")}
              text={t(
                "setup.optSampleText",
                "6 practice members. Remove them in one tap.",
              )}
              onClick={addSample}
              disabled={busy}
            />
          </div>
        )}

        {step < 4 && (
          <Button variant="ghost" fullWidth onClick={later}>
            {t("setup.later", "Do this later")}
          </Button>
        )}
      </div>
    </div>
  );
}

function Choice({
  icon,
  title,
  text,
  onClick,
  disabled,
}: {
  icon: ReactNode;
  title: string;
  text: string;
  onClick: () => void;
  disabled?: boolean;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      className="w-full flex items-center gap-4 rounded-2xl bg-ak-surface border border-ak-line p-4 text-left min-h-16 hover:border-ak-red disabled:opacity-60"
    >
      <span className="w-12 h-12 rounded-xl bg-ak-red-tint text-ak-red grid place-items-center shrink-0">
        {icon}
      </span>
      <span className="min-w-0">
        <span className="block ak-body font-semibold text-ak-ink">{title}</span>
        <span className="block ak-small text-ak-muted">{text}</span>
      </span>
    </button>
  );
}
