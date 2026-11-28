import { GARANTIE_OPTIONS, GARANTIE_PLACEHOLDER } from "../../lib/garantieOptions";

export default function GarantieSelect({ value = "", onChange, className = "glass-input w-full" }) {
  const isLegacy = value && !GARANTIE_OPTIONS.includes(value);

  return (
    <select
      name="garantie"
      value={value}
      onChange={(e) => onChange(e.target.value)}
      className={className}
    >
      <option value="">{GARANTIE_PLACEHOLDER}</option>
      {GARANTIE_OPTIONS.map((option) => (
        <option key={option} value={option}>
          {option}
        </option>
      ))}
      {isLegacy && (
        <option value={value}>{value} (valeur existante)</option>
      )}
    </select>
  );
}
