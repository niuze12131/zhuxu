"use client";

import type { ReactNode } from "react";

export type ChipOption = {
  value: string;
  label: string;
  /** 状态点色：do / doing / blocked / done */
  dot?: "todo" | "doing" | "blocked" | "done";
};

/**
 * 低基数枚举控件：一组原生 radio（外观为 chip），键盘/读屏可用。
 * 支持受控（value + onChange）与非受控（defaultValue）两种用法，表单字段名不变。
 */
export function ChoiceChips({
  name,
  options,
  ariaLabel,
  defaultValue,
  value,
  onChange,
  disabled,
}: {
  name: string;
  options: ChipOption[];
  ariaLabel: string;
  defaultValue?: string;
  value?: string;
  onChange?: (value: string) => void;
  disabled?: boolean;
}): ReactNode {
  const controlled = value !== undefined;
  return (
    <div className="fs-chips" role="radiogroup" aria-label={ariaLabel}>
      {options.map((o) => (
        <label className="fs-chip" key={o.value}>
          <input
            type="radio"
            name={name}
            value={o.value}
            disabled={disabled}
            checked={controlled ? value === o.value : undefined}
            defaultChecked={controlled ? undefined : defaultValue === o.value}
            onChange={(e) => {
              if (e.currentTarget.checked) onChange?.(o.value);
            }}
          />
          <span>
            {o.dot ? <i className={`fs-dot is-${o.dot}`} /> : null}
            {o.label}
          </span>
        </label>
      ))}
    </div>
  );
}

/** 把工作包状态 code 映射到 chip 的状态点色 */
export function statusDot(code: string): "todo" | "doing" | "blocked" | "done" | undefined {
  return code === "in_progress" ? "doing" : code === "blocked" ? "blocked" : code === "done" ? "done" : "todo";
}
