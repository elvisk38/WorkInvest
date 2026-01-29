import { useMemo } from "react";
import { Check, X } from "lucide-react";

interface PasswordStrengthProps {
  password: string;
}

export function PasswordStrength({ password }: PasswordStrengthProps) {
  const checks = useMemo(() => {
    return {
      length: password.length >= 6,
      hasUppercase: /[A-Z]/.test(password),
      hasLowercase: /[a-z]/.test(password),
      hasNumber: /\d/.test(password),
    };
  }, [password]);

  const strength = useMemo(() => {
    const passedChecks = Object.values(checks).filter(Boolean).length;
    if (passedChecks === 0) return { label: "", color: "", width: "0%" };
    if (passedChecks === 1) return { label: "Weak", color: "bg-red-500", width: "25%" };
    if (passedChecks === 2) return { label: "Fair", color: "bg-orange-500", width: "50%" };
    if (passedChecks === 3) return { label: "Good", color: "bg-yellow-500", width: "75%" };
    return { label: "Strong", color: "bg-green-500", width: "100%" };
  }, [checks]);

  if (!password) return null;

  return (
    <div className="space-y-2 mt-2">
      <div className="h-1.5 w-full bg-white/10 rounded-full overflow-hidden">
        <div 
          className={`h-full ${strength.color} transition-all duration-300`}
          style={{ width: strength.width }}
        />
      </div>
      <div className="flex justify-between items-center">
        <span className="text-xs text-white/60">Password strength:</span>
        <span className={`text-xs font-medium ${
          strength.label === "Strong" ? "text-green-400" :
          strength.label === "Good" ? "text-yellow-400" :
          strength.label === "Fair" ? "text-orange-400" :
          "text-red-400"
        }`}>
          {strength.label}
        </span>
      </div>
      <div className="grid grid-cols-2 gap-1 text-xs">
        <div className={`flex items-center gap-1 ${checks.length ? "text-green-400" : "text-white/40"}`}>
          {checks.length ? <Check className="w-3 h-3" /> : <X className="w-3 h-3" />}
          6+ characters
        </div>
        <div className={`flex items-center gap-1 ${checks.hasUppercase ? "text-green-400" : "text-white/40"}`}>
          {checks.hasUppercase ? <Check className="w-3 h-3" /> : <X className="w-3 h-3" />}
          Uppercase letter
        </div>
        <div className={`flex items-center gap-1 ${checks.hasLowercase ? "text-green-400" : "text-white/40"}`}>
          {checks.hasLowercase ? <Check className="w-3 h-3" /> : <X className="w-3 h-3" />}
          Lowercase letter
        </div>
        <div className={`flex items-center gap-1 ${checks.hasNumber ? "text-green-400" : "text-white/40"}`}>
          {checks.hasNumber ? <Check className="w-3 h-3" /> : <X className="w-3 h-3" />}
          Number
        </div>
      </div>
    </div>
  );
}
