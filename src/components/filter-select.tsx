"use client";

import { useRouter } from "next/navigation";

type Option = { value: string; label: string };

export default function FilterSelect({
  param,
  label,
  value,
  options,
}: {
  param: string;
  label: string;
  value: string;
  options: Option[];
}) {
  const router = useRouter();

  return (
    <div className="row">
      <label className="meta" htmlFor={`filtro-${param}`}>
        {label}
      </label>
      <select
        id={`filtro-${param}`}
        className="select select-inline"
        value={value}
        onChange={(event) => {
          const next = event.target.value;
          router.replace(next ? `?${param}=${encodeURIComponent(next)}` : "?");
        }}
      >
        {options.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
    </div>
  );
}
