import { useState, type ComponentProps } from "react";
import { Input } from "@/shared/components/ui/input";

type Props = Omit<ComponentProps<typeof Input>, "value" | "onChange" | "type"> & {
  value: number;
  onValue: (value: number) => void;
};

// Chỉ chữ số và một dấu chấm: Number() còn nhận "0x10", "1e1".
const parse = (text: string) => /^\d*\.?\d+$|^\d+\.$/.test(text.trim()) ? Number(text.trim()) : Number.NaN;
const format = (value: number) => Number.isFinite(value) ? String(value) : "";

/**
 * Ô số luôn dùng dấu chấm thập phân, không theo locale trình duyệt (input type="number" ở máy tiếng Việt hiện "1,99").
 * Giữ chuỗi đang gõ (vd "1.") để người dùng gõ tiếp được phần thập phân.
 */
export function DecimalInput({ value, onValue, ...props }: Props) {
  const [text, setText] = useState(() => format(value));
  // Giá trị đổi từ ngoài (vd mức mặc định vừa được tạo): hiện giá trị mới thay cho chuỗi cũ.
  const shown = Object.is(parse(text), value) ? text : format(value);
  return <Input {...props} type="text" inputMode="decimal" value={shown} onChange={event => {
    const next = event.target.value.replace(",", ".");
    setText(next);
    onValue(parse(next));
  }} />;
}
