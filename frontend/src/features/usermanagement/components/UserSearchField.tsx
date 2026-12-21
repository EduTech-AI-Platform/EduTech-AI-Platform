import type { InputHTMLAttributes } from "react";

type Props = Omit<InputHTMLAttributes<HTMLInputElement>, "type" | "value" | "onChange"> & {
  value: string;
  onValueChange: (value: string) => void;
};

export function UserSearchField({ value, onValueChange, ...props }: Props) {
  return <input {...props} type="search" value={value} onChange={event => onValueChange(event.target.value)} />;
}
