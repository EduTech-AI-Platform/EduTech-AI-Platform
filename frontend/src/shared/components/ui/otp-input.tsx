import React, { useRef, useEffect } from "react";
import { cn } from "@/shared/lib/utils";

interface OtpInputProps {
  length?: number;
  value: string;
  onChange: (value: string) => void;
  onComplete?: (value: string) => void;
  disabled?: boolean;
  autoFocus?: boolean;
  className?: string;
}

export const OtpInput: React.FC<OtpInputProps> = ({
  length = 6,
  value,
  onChange,
  onComplete,
  disabled = false,
  autoFocus = true,
  className,
}) => {
  const inputRefs = useRef<(HTMLInputElement | null)[]>([]);

  // Split value into array of characters padded to length
  const digits = Array.from({ length }, (_, i) => value[i] || "");

  useEffect(() => {
    if (autoFocus && inputRefs.current[0] && !disabled) {
      inputRefs.current[0].focus();
    }
  }, [autoFocus, disabled]);

  useEffect(() => {
    if (value === "" && inputRefs.current[0] && !disabled) {
      inputRefs.current[0].focus();
    }
  }, [value, disabled]);

  const handleChange = (index: number, e: React.ChangeEvent<HTMLInputElement>) => {
    const inputValue = e.target.value;
    // Extract only digits
    const cleanDigits = inputValue.replace(/\D/g, "");

    if (cleanDigits.length === 0) {
      // User cleared the box
      const newDigits = [...digits];
      newDigits[index] = "";
      const newValue = newDigits.join("");
      onChange(newValue);
      return;
    }

    if (cleanDigits.length === 1) {
      // Single digit entered
      const newDigits = [...digits];
      newDigits[index] = cleanDigits;
      const newValue = newDigits.join("");
      onChange(newValue);

      if (index < length - 1) {
        inputRefs.current[index + 1]?.focus();
      }

      if (newValue.length === length && onComplete) {
        onComplete(newValue);
      }
    } else {
      // Multiple digits entered (e.g. autofill or fast typing)
      handlePastedContent(cleanDigits);
    }
  };

  const handleKeyDown = (index: number, e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Backspace") {
      if (!digits[index] && index > 0) {
        // Current box empty, move back and clear previous
        const newDigits = [...digits];
        newDigits[index - 1] = "";
        onChange(newDigits.join(""));
        inputRefs.current[index - 1]?.focus();
      } else {
        const newDigits = [...digits];
        newDigits[index] = "";
        onChange(newDigits.join(""));
      }
    } else if (e.key === "ArrowLeft" && index > 0) {
      inputRefs.current[index - 1]?.focus();
    } else if (e.key === "ArrowRight" && index < length - 1) {
      inputRefs.current[index + 1]?.focus();
    }
  };

  const handlePaste = (e: React.ClipboardEvent<HTMLInputElement>) => {
    e.preventDefault();
    const pastedText = e.clipboardData.getData("text");
    const clean = pastedText.replace(/\D/g, "").slice(0, length);
    handlePastedContent(clean);
  };

  const handlePastedContent = (cleanDigits: string) => {
    onChange(cleanDigits);
    const nextIndex = Math.min(cleanDigits.length, length - 1);
    inputRefs.current[nextIndex]?.focus();
    if (cleanDigits.length === length && onComplete) {
      onComplete(cleanDigits);
    }
  };

  return (
    <div className={cn("flex items-center justify-center gap-2 sm:gap-3", className)}>
      {Array.from({ length }).map((_, index) => (
        <input
          key={index}
          ref={(el) => (inputRefs.current[index] = el)}
          type="text"
          inputMode="numeric"
          autoComplete="one-time-code"
          pattern="[0-9]*"
          maxLength={length}
          value={digits[index]}
          disabled={disabled}
          onChange={(e) => handleChange(index, e)}
          onKeyDown={(e) => handleKeyDown(index, e)}
          onPaste={handlePaste}
          onFocus={(e) => e.target.select()}
          className={cn(
            "h-12 w-10 sm:h-14 sm:w-12 text-center text-xl font-bold font-mono rounded-lg border-2 bg-background transition-all",
            "focus:outline-none focus:border-primary focus:ring-2 focus:ring-primary/20",
            digits[index] ? "border-primary/60 bg-primary/5" : "border-input",
            disabled && "opacity-50 cursor-not-allowed"
          )}
          aria-label={`Digit ${index + 1} of ${length}`}
        />
      ))}
    </div>
  );
};
