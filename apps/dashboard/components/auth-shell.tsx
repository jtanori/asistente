"use client";

import { Eye, EyeOff } from "lucide-react";
import { useState, type ReactNode, type Ref } from "react";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
} from "@/components/ui/card";
import { FormField } from "@/components/ui/form-field";
import {
  InputGroup,
  InputGroupAddon,
  InputGroupButton,
  InputGroupInput,
} from "@/components/ui/input-group";

export function AuthBrand() {
  return (
    <div className="flex justify-center">
      <span className="text-lg font-semibold leading-none text-foreground">
        <span aria-hidden="true" className="text-brand-terracotta">
          ✦
        </span>{" "}
        Wasistant
      </span>
    </div>
  );
}

interface AuthShellProps {
  title: string;
  description: string;
  children: ReactNode;
  footer?: ReactNode;
}

export function AuthShell({ title, description, children, footer }: AuthShellProps) {
  return (
    <main className="auth-shell grid min-h-svh place-items-center bg-muted/40 p-4">
      <div className="grid w-full max-w-sm gap-6">
        <AuthBrand />
        <Card>
          <CardHeader className="text-left">
            <h1 className="text-xl font-semibold leading-none text-card-foreground">
              {title}
            </h1>
            <CardDescription>{description}</CardDescription>
          </CardHeader>
          <CardContent>{children}</CardContent>
        </Card>
        {footer ? (
          <div className="text-center text-xs text-muted-foreground">{footer}</div>
        ) : null}
      </div>
    </main>
  );
}

interface PasswordFieldProps {
  label: string;
  name: string;
  value: string;
  onChange: (value: string) => void;
  autoComplete: string;
  error?: string;
  required?: boolean;
  placeholder?: string;
  maxLength?: number;
  inputRef?: Ref<HTMLInputElement>;
  showLabel: string;
  hideLabel: string;
}

export function PasswordField({
  label,
  name,
  value,
  onChange,
  autoComplete,
  error,
  required = false,
  placeholder,
  maxLength,
  inputRef,
  showLabel,
  hideLabel,
}: PasswordFieldProps) {
  const [visible, setVisible] = useState(false);
  return (
    <FormField label={label} error={error} required={required}>
      <InputGroup>
        <InputGroupInput
          ref={inputRef}
          name={name}
          type={visible ? "text" : "password"}
          value={value}
          onChange={(event) => onChange(event.target.value)}
          required={required}
          autoComplete={autoComplete}
          placeholder={placeholder}
          maxLength={maxLength}
        />
        <InputGroupAddon align="end">
          <InputGroupButton
            aria-label={visible ? hideLabel : showLabel}
            aria-pressed={visible}
            onClick={() => setVisible((current) => !current)}
          >
            {visible ? <EyeOff aria-hidden="true" /> : <Eye aria-hidden="true" />}
          </InputGroupButton>
        </InputGroupAddon>
      </InputGroup>
    </FormField>
  );
}
