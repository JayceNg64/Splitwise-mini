import {
  Children,
  createContext,
  isValidElement,
  useContext,
  useEffect,
  useId,
  useRef,
  useState,
  type CSSProperties,
  type ReactNode,
  type SelectHTMLAttributes,
} from "react";
import { createPortal } from "react-dom";
import "../../styles/select.css";

export const SelectLabelContext = createContext<string | undefined>(undefined);
type Props = Omit<
  SelectHTMLAttributes<HTMLSelectElement>,
  "onChange" | "multiple" | "size"
> & {
  onChange?: (event: { target: { value: string } }) => void;
};
type Option = { value: string; label: string; disabled: boolean };
function optionsFrom(children: ReactNode): Option[] {
  return Children.toArray(children).flatMap((child) => {
    if (
      !isValidElement<{
        value?: string;
        children?: ReactNode;
        disabled?: boolean;
      }>(child)
    )
      return [];
    if (child.type !== "option") return optionsFrom(child.props.children);
    const label = Children.toArray(child.props.children).join("");
    return [
      {
        value: String(child.props.value ?? label),
        label,
        disabled: !!child.props.disabled,
      },
    ];
  });
}

export function Select({
  children,
  value,
  onChange,
  disabled,
  className = "",
  style,
  ...props
}: Props) {
  const fieldLabel = useContext(SelectLabelContext);
  const id = useId();
  const options = optionsFrom(children);
  const selected = options.findIndex((o) => o.value === String(value ?? ""));
  const [open, setOpen] = useState(false);
  const [invalid, setInvalid] = useState(false);
  const [active, setActive] = useState(0);
  const [position, setPosition] = useState<CSSProperties>({});
  const trigger = useRef<HTMLButtonElement>(null);
  const menu = useRef<HTMLDivElement>(null);
  const search = useRef({ text: "", time: 0 });
  const enabled = options
    .map((o, i) => (!o.disabled ? i : -1))
    .filter((i) => i >= 0);
  const label = props["aria-label"] ?? fieldLabel;
  function show(last = false) {
    if (disabled || !enabled.length) return;
    const rect = trigger.current!.getBoundingClientRect();
    const width = Math.min(Math.max(rect.width, 220), window.innerWidth - 24);
    const below = window.innerHeight - rect.bottom - 16;
    const above = rect.top - 16;
    const upward = below < 200 && above > below;
    setPosition({
      position: "fixed",
      width,
      left: Math.max(12, Math.min(rect.left, window.innerWidth - width - 12)),
      maxHeight: Math.min(320, upward ? above : below),
      ...(upward
        ? { bottom: window.innerHeight - rect.top + 6 }
        : { top: rect.bottom + 6 }),
    });
    setActive(
      selected >= 0 && !options[selected].disabled
        ? selected
        : enabled[last ? enabled.length - 1 : 0],
    );
    setOpen(true);
  }
  function choose(index: number) {
    if (!options[index] || options[index].disabled || disabled) return;
    setInvalid(false);
    onChange?.({ target: { value: options[index].value } });
    setOpen(false);
    trigger.current?.focus();
  }
  useEffect(() => {
    if (!open) return;
    if (disabled) {
      setOpen(false);
      return;
    }
    const outside = (event: PointerEvent) => {
      if (
        !trigger.current?.contains(event.target as Node) &&
        !menu.current?.contains(event.target as Node)
      )
        setOpen(false);
    };
    const close = (event: Event) => {
      if (!menu.current?.contains(event.target as Node)) setOpen(false);
    };
    document.addEventListener("pointerdown", outside);
    window.addEventListener("resize", close);
    window.addEventListener("scroll", close, true);
    return () => {
      document.removeEventListener("pointerdown", outside);
      window.removeEventListener("resize", close);
      window.removeEventListener("scroll", close, true);
    };
  }, [open, disabled]);
  useEffect(() => {
    if (open)
      menu.current
        ?.querySelector(`[data-index="${active}"]`)
        ?.scrollIntoView({ block: "nearest" });
  }, [open, active]);
  return (
    <span
      className={`select-control ${className === "input" ? "" : className}`}
      style={style}
    >
      <select
        {...props}
        value={value}
        disabled={disabled}
        aria-hidden="true"
        tabIndex={-1}
        className="select-native"
        onChange={(event) => onChange?.(event)}
        onInvalid={(event) => {
          event.preventDefault();
          setInvalid(true);
          trigger.current?.focus();
        }}
      >
        {children}
      </select>
      <button
        ref={trigger}
        id={props.id ? `${props.id}-trigger` : undefined}
        type="button"
        className="select-trigger"
        role="combobox"
        aria-label={label}
        aria-labelledby={props["aria-labelledby"]}
        aria-invalid={invalid || props["aria-invalid"]}
        aria-describedby={invalid ? `${id}-error` : props["aria-describedby"]}
        aria-required={props.required}
        aria-expanded={open}
        aria-controls={open ? id : undefined}
        aria-haspopup="listbox"
        aria-activedescendant={open ? `${id}-${active}` : undefined}
        disabled={disabled}
        onBlur={() => setOpen(false)}
        onClick={() => (open ? setOpen(false) : show())}
        onKeyDown={(event) => {
          if (!enabled.length) return;
          if (event.key === "Tab") {
            setOpen(false);
            return;
          }
          if (event.key === "Escape") {
            event.preventDefault();
            setOpen(false);
            return;
          }
          if (
            ["ArrowDown", "ArrowUp", "Home", "End", "Enter", " "].includes(
              event.key,
            )
          ) {
            event.preventDefault();
            if (!open) {
              show(event.key === "ArrowUp" || event.key === "End");
              return;
            }
            if (event.key === "Enter" || event.key === " ") {
              choose(active);
              return;
            }
            const current = enabled.indexOf(active);
            setActive(
              event.key === "Home"
                ? enabled[0]
                : event.key === "End"
                  ? enabled[enabled.length - 1]
                  : enabled[
                      Math.max(
                        0,
                        Math.min(
                          enabled.length - 1,
                          current + (event.key === "ArrowDown" ? 1 : -1),
                        ),
                      )
                    ],
            );
          } else if (
            event.key.length === 1 &&
            !event.ctrlKey &&
            !event.metaKey &&
            !event.altKey
          ) {
            event.preventDefault();
            const now = Date.now();
            search.current.text =
              (now - search.current.time < 600 ? search.current.text : "") +
              event.key.toLocaleLowerCase("vi");
            search.current.time = now;
            const match = enabled.find((i) =>
              options[i].label
                .toLocaleLowerCase("vi")
                .startsWith(search.current.text),
            );
            if (!open) show();
            if (match !== undefined) setActive(match);
          }
        }}
      >
        <span className="select-value">
          {options[selected]?.label ?? "Chọn một giá trị…"}
        </span>
        <svg
          className="select-chevron"
          width="18"
          height="18"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.8"
          aria-hidden="true"
        >
          <path d="m6 9 6 6 6-6" />
        </svg>
      </button>
      {open &&
        createPortal(
          <div
            ref={menu}
            id={id}
            className="select-menu"
            role="listbox"
            aria-label={label}
            style={position}
            onMouseDown={(event) => event.preventDefault()}
          >
            {options.map((option, index) => (
              <div
                id={`${id}-${index}`}
                key={option.value}
                data-index={index}
                role="option"
                aria-selected={index === selected}
                aria-disabled={option.disabled || undefined}
                className={`select-option${index === active ? " is-active" : ""}${index === selected ? " is-selected" : ""}`}
                onPointerMove={() => !option.disabled && setActive(index)}
                onClick={() => choose(index)}
              >
                <span>{option.label}</span>
                <span className="select-check" aria-hidden="true">
                  {index === selected ? "✓" : ""}
                </span>
              </div>
            ))}
          </div>,
          document.body,
        )}
      {invalid && (
        <span id={`${id}-error`} className="select-error" role="alert">
          Vui lòng chọn một giá trị.
        </span>
      )}
    </span>
  );
}
