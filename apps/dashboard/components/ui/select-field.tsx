"use client";

import type * as React from "react";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  decodeSelectValue,
  encodeSelectValue,
  selectOptionKey,
} from "@/lib/select-value";

export type SelectFieldOption = {
  value: string;
  label: string;
  disabled?: boolean;
};

export function SelectField({
  value,
  onValueChange,
  options,
  disabled,
  id,
  "aria-invalid": ariaInvalid,
  "aria-describedby": ariaDescribedBy,
  "aria-required": ariaRequired,
  className,
  placeholder,
  name,
  "aria-label": ariaLabel,
  triggerRef,
}: {
  value: string;
  onValueChange: (value: string) => void;
  options: ReadonlyArray<SelectFieldOption>;
  disabled?: boolean;
  id?: string;
  "aria-invalid"?: boolean;
  "aria-describedby"?: string;
  "aria-required"?: boolean;
  className?: string;
  placeholder?: string;
  name?: string;
  "aria-label"?: string;
  triggerRef?: React.Ref<HTMLButtonElement>;
}) {
  return (
    <Select
      name={name}
      value={encodeSelectValue(value, options)}
      onValueChange={(next) => {
        const decoded = decodeSelectValue(next, options);
        if (decoded !== null) onValueChange(decoded);
      }}
      disabled={disabled}
    >
      <SelectTrigger
        id={id}
        ref={triggerRef}
        aria-label={ariaLabel}
        aria-invalid={ariaInvalid || undefined}
        aria-describedby={ariaDescribedBy}
        aria-required={ariaRequired || undefined}
        className={className}
      >
        <SelectValue placeholder={placeholder} />
      </SelectTrigger>
      <SelectContent>
        {options.map((option, index) => (
          <SelectItem
            key={selectOptionKey(index)}
            value={selectOptionKey(index)}
            disabled={option.disabled}
          >
            {option.label}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}
