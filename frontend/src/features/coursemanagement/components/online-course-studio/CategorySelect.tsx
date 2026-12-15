import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/shared/components/ui/select";

interface CategorySelectProps {
  id?: string;
  value: string;
  options: string[];
  onChange: (value: string) => void;
}

export function CategorySelect({
  id,
  value,
  options,
  onChange,
}: CategorySelectProps) {
  const items =
    value && !options.includes(value) ? [...options, value] : options;

  return (
    <Select value={value} onValueChange={onChange}>
      <SelectTrigger id={id} className="w-full">
        <SelectValue placeholder="Select category" />
      </SelectTrigger>
      <SelectContent position="popper" className="max-h-48 overflow-y-auto">
        {items.map((item) => (
          <SelectItem key={item} value={item}>
            {item}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}
