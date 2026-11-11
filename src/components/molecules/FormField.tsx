import React from "react";
import { Input, type InputProps } from "../atoms/Input";

export interface FormFieldProps extends InputProps {
  label: string;
  errorText?: string;
  helperText?: string;
  required?: boolean;
}

export const FormField = React.forwardRef<HTMLInputElement, FormFieldProps>(
  ({ id, label, errorText, helperText, required, ...inputProps }, ref) => {
    const inputId = id || label.toLowerCase().replace(/\s+/g, "-");
    const errorId = `${inputId}-error`;
    const helperId = `${inputId}-helper`;

    return (
      <div className="flex flex-col gap-1.5 w-full">
        <label
          htmlFor={inputId}
          className="text-sm font-semibold text-slate-700 dark:text-slate-200"
        >
          {label}
          {required && <span className="text-rose-500 ml-1" aria-hidden="true">*</span>}
        </label>

        <Input
          ref={ref}
          id={inputId}
          error={Boolean(errorText)}
          aria-describedby={errorText ? errorId : helperText ? helperId : undefined}
          {...inputProps}
        />

        {errorText && (
          <span id={errorId} role="alert" className="text-xs text-rose-600 font-medium">
            {errorText}
          </span>
        )}

        {!errorText && helperText && (
          <span id={helperId} className="text-xs text-slate-500">
            {helperText}
          </span>
        )}
      </div>
    );
  }
);

FormField.displayName = "FormField";

