import type {
  ButtonHTMLAttributes,
  InputHTMLAttributes,
  ReactNode,
  SelectHTMLAttributes,
} from "react";

type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: "text" | "primary" | "icon" | "chip" | "jump";
};

export function Button({
  variant = "text",
  className = "",
  ...props
}: ButtonProps) {
  return <button className={`button button--${variant} ${className}`} {...props} />;
}

export function Icon({
  src,
  alt = "",
  className = "",
}: {
  src: string;
  alt?: string;
  className?: string;
}) {
  return <img className={`icon ${className}`} src={src} alt={alt} />;
}

export function SearchField({
  icon,
  ...props
}: InputHTMLAttributes<HTMLInputElement> & { icon: string }) {
  return (
    <label className="search-field">
      <Icon src={icon} />
      <input {...props} />
    </label>
  );
}

export function SelectField({
  children,
  arrow,
  ...props
}: SelectHTMLAttributes<HTMLSelectElement> & {
  children: ReactNode;
  arrow: string;
}) {
  return (
    <label className="select-field">
      <select {...props}>{children}</select>
      <Icon src={arrow} />
    </label>
  );
}

export function Checkbox({
  checked,
  onChange,
  label,
}: {
  checked: boolean;
  onChange: () => void;
  label: string;
}) {
  return (
    <Button
      className={checked ? "checkbox checkbox--checked" : "checkbox"}
      variant="icon"
      role="checkbox"
      aria-checked={checked}
      aria-label={label}
      onClick={onChange}
    >
      {checked ? <span aria-hidden="true">✓</span> : null}
    </Button>
  );
}

export function SegmentedControl({
  items,
  onChange,
}: {
  items: Array<{ label: string; icon: string; active?: boolean }>;
  onChange?: (label: string) => void;
}) {
  return (
    <div className="segmented" role="group" aria-label="View">
      {items.map((item) => (
        <Button
          key={item.label}
          className={item.active ? "segmented__item is-active" : "segmented__item"}
          variant="text"
          aria-pressed={item.active}
          onClick={() => onChange?.(item.label)}
        >
          <Icon src={item.icon} />
          <span>{item.label}</span>
        </Button>
      ))}
    </div>
  );
}
