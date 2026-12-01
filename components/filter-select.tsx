"use client";

import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

interface FilterSelectProps {
  label: string;
  value: string;
  onChange: (value: string) => void;
  items: { value: string; label: string }[];
  /** Chữ hiện khi chưa chọn gì (value rỗng). */
  placeholder?: string;
}

export function FilterSelect({ label, value, onChange, items, placeholder }: FilterSelectProps) {
  return (
    <Select value={value} onValueChange={(v) => onChange(v ?? items[0].value)} items={items}>
      <SelectTrigger aria-label={label} className="h-9 w-full">
        <SelectValue placeholder={placeholder} />
      </SelectTrigger>
      <SelectContent alignItemWithTrigger={false}>
        {items.map((i) => (
          <SelectItem key={i.value} value={i.value}>
            {i.label}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}
