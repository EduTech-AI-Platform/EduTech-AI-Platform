import { Input } from "@/shared/components/ui/input";
import { type ComponentProps, useEffect, useState } from "react";

type NumericInputProps = Omit<ComponentProps<typeof Input>, "type" | "value" | "onChange"> & {
  value: number | "";
  onValueChange: (value: number | "") => void;
};

export function NumericInput({ value, onValueChange, onFocus, onBlur, ...props }: NumericInputProps) {
  const [text, setText] = useState(String(value));
  const [focused, setFocused] = useState(false);

  useEffect(() => {
    if (!focused) setText(String(value));
  }, [value, focused]);

  return (
    <Input
      {...props}
      type="number"
      value={text}
      onFocus={(event) => {
        setFocused(true);
        onFocus?.(event);
      }}
      onChange={(event) => {
        const normalized = event.target.value.replace(/^(-?)0+(?=\d)/, "$1");
        setText(normalized);
        onValueChange(normalized === "" ? "" : Number(normalized));
      }}
      onBlur={(event) => {
        setFocused(false);
        onBlur?.(event);
      }}
    />
  );
}
