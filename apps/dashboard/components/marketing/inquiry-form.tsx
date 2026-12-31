"use client";

import Link from "next/link";
import { useEffect, useId, useRef, useState } from "react";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button, buttonVariants } from "@/components/ui/button";
import { FormField } from "@/components/ui/form-field";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import type { ContactPageContent } from "@/lib/marketing-contact-content";

type FieldKey =
  | "name"
  | "businessName"
  | "email"
  | "phone"
  | "industry"
  | "message"
  | "consent";

type FieldErrors = Partial<Record<FieldKey, string>>;

interface InquiryResponse {
  ok?: boolean;
  error?: string;
  issues?: Array<{ path?: string; message?: string }>;
}

const SERVER_FIELD_KEYS: Record<string, FieldKey> = {
  name: "name",
  businessName: "businessName",
  email: "email",
  phone: "phone",
  industry: "industry",
  message: "message",
  consent: "consent",
};

export function InquiryForm({ content }: { content: ContactPageContent }) {
  const idPrefix = useId().replace(/[^a-zA-Z0-9_-]/g, "");
  const summaryRef = useRef<HTMLDivElement>(null);
  const successRef = useRef<HTMLDivElement>(null);
  const [name, setName] = useState("");
  const [businessName, setBusinessName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [industry, setIndustry] = useState("");
  const [message, setMessage] = useState("");
  const [consent, setConsent] = useState(false);
  const [website, setWebsite] = useState("");
  const [errors, setErrors] = useState<FieldErrors>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const [submitted, setSubmitted] = useState(false);

  useEffect(() => {
    if ((formError || Object.keys(errors).length > 0) && summaryRef.current) {
      summaryRef.current.focus();
    }
  }, [formError, errors]);

  useEffect(() => {
    if (submitted) successRef.current?.focus();
  }, [submitted]);

  function validate(): FieldErrors {
    const next: FieldErrors = {};
    if (!name.trim()) next.name = content.errors.nameRequired;
    if (!businessName.trim()) next.businessName = content.errors.businessNameRequired;
    if (!email.trim()) next.email = content.errors.emailRequired;
    else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) next.email = content.errors.emailInvalid;
    if (phone.trim() && !/^[+().\-\s\d]+$/.test(phone.trim())) next.phone = content.errors.phoneInvalid;
    if (!industry) next.industry = content.errors.industryRequired;
    if (message.trim().length < 10) next.message = content.errors.messageMin;
    if (!consent) next.consent = content.errors.consentRequired;
    return next;
  }

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending) return;
    setFormError(null);
    const nextErrors = validate();
    if (Object.keys(nextErrors).length > 0) {
      setErrors(nextErrors);
      setFormError(content.errors.formTitle);
      return;
    }
    setErrors({});
    setPending(true);
    try {
      const response = await fetch("/api/public/inquiry", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          name: name.trim(),
          businessName: businessName.trim(),
          email: email.trim(),
          phone: phone.trim(),
          industry,
          message: message.trim(),
          locale: content.locale,
          consent,
          sourcePath: window.location.pathname,
          website,
        }),
      });
      const body = (await response.json().catch(() => null)) as InquiryResponse | null;
      if (response.ok) {
        setSubmitted(true);
        setName("");
        setBusinessName("");
        setEmail("");
        setPhone("");
        setIndustry("");
        setMessage("");
        setConsent(false);
        setWebsite("");
        return;
      }
      if (response.status === 422 && body?.issues?.length) {
        const mapped: FieldErrors = {};
        for (const issue of body.issues) {
          const field = issue.path ? SERVER_FIELD_KEYS[issue.path.split(".")[0] ?? ""] : undefined;
          if (field && !mapped[field]) {
            mapped[field] = fieldErrorFor(content, field);
          }
        }
        setErrors(mapped);
        setFormError(content.errors.formTitle);
        return;
      }
      setFormError(
        response.status === 429
          ? content.errors.rateLimited
          : content.errors.unavailable,
      );
    } catch {
      setFormError(content.errors.unavailable);
    } finally {
      setPending(false);
    }
  }

  const hasFieldErrors = Object.keys(errors).length > 0;
  const alertTitle = hasFieldErrors
    ? content.errors.formTitle
    : (formError ?? content.errors.formTitle);
  const errorList = Array.from(
    new Set([
      ...Object.values(errors).filter(Boolean),
      ...(hasFieldErrors && formError && formError !== content.errors.formTitle
        ? [formError]
        : []),
    ].filter(Boolean) as string[]),
  );

  if (submitted) {
    return (
      <div
        id="inquiry-form"
        data-slot="inquiry-form"
        ref={successRef}
        tabIndex={-1}
        className="scroll-mt-24 outline-none"
      >
        <Alert variant="success" role="status" data-slot="inquiry-success">
          <AlertTitle>{content.success.title}</AlertTitle>
          <AlertDescription>{content.success.description}</AlertDescription>
        </Alert>
        <div className="mt-5 flex flex-wrap items-center gap-3">
          <Link href={content.success.backHref} className={buttonVariants({ variant: "outline" })}>
            {content.success.backLabel}
          </Link>
          <Button type="button" variant="ghost" onClick={() => setSubmitted(false)}>
            {content.success.againLabel}
          </Button>
        </div>
      </div>
    );
  }

  return (
    <form
      id="inquiry-form"
      data-slot="inquiry-form"
      noValidate
      onSubmit={handleSubmit}
      className="grid scroll-mt-24 gap-5"
    >
      <div className="grid gap-1">
        <h2 className="text-2xl font-bold tracking-tight text-foreground">
          {content.formTitle}
        </h2>
        <p className="text-sm leading-relaxed text-muted-foreground">
          {content.formDescription}
        </p>
      </div>

      {formError || hasFieldErrors ? (
        <div
          ref={summaryRef}
          tabIndex={-1}
          data-slot="inquiry-error-summary"
          className="rounded-lg outline-none"
        >
          <Alert variant="destructive">
            <AlertTitle>{alertTitle}</AlertTitle>
            {errorList.length > 0 ? (
              <AlertDescription>
                <ul className="mt-1 list-disc pl-5">
                  {errorList.map((item) => (
                    <li key={item}>{item}</li>
                  ))}
                </ul>
              </AlertDescription>
            ) : null}
          </Alert>
        </div>
      ) : null}

      <div className="hidden" aria-hidden="true">
        <label htmlFor={`${idPrefix}-website`}>Website</label>
        <input
          id={`${idPrefix}-website`}
          name="website"
          tabIndex={-1}
          autoComplete="off"
          value={website}
          onChange={(event) => setWebsite(event.target.value)}
        />
      </div>

      <div className="grid gap-5 sm:grid-cols-2">
        <FormField label={content.fields.name.label} error={errors.name} required>
          <Input
            name="name"
            autoComplete="name"
            maxLength={120}
            placeholder={content.fields.name.placeholder}
            value={name}
            onChange={(event) => setName(event.target.value)}
            disabled={pending}
            aria-invalid={Boolean(errors.name) || undefined}
          />
        </FormField>
        <FormField label={content.fields.businessName.label} error={errors.businessName} required>
          <Input
            name="businessName"
            autoComplete="organization"
            maxLength={160}
            placeholder={content.fields.businessName.placeholder}
            value={businessName}
            onChange={(event) => setBusinessName(event.target.value)}
            disabled={pending}
            aria-invalid={Boolean(errors.businessName) || undefined}
          />
        </FormField>
        <FormField label={content.fields.email.label} error={errors.email} required>
          <Input
            name="email"
            type="email"
            inputMode="email"
            autoComplete="email"
            autoCapitalize="none"
            spellCheck={false}
            maxLength={254}
            placeholder={content.fields.email.placeholder}
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            disabled={pending}
            aria-invalid={Boolean(errors.email) || undefined}
          />
        </FormField>
        <FormField
          label={content.fields.phone.label}
          error={errors.phone}
          hint={content.fields.phone.hint}
        >
          <Input
            name="phone"
            type="tel"
            inputMode="tel"
            autoComplete="tel"
            maxLength={40}
            placeholder={content.fields.phone.placeholder}
            value={phone}
            onChange={(event) => setPhone(event.target.value)}
            disabled={pending}
            aria-invalid={Boolean(errors.phone) || undefined}
          />
        </FormField>
        <div className="sm:col-span-2">
          <FormField label={content.fields.industry.label} error={errors.industry} required>
            <Select
              name="industry"
              value={industry}
              onChange={(event) => setIndustry(event.target.value)}
              disabled={pending}
              aria-invalid={Boolean(errors.industry) || undefined}
            >
              <option value="">{content.fields.industry.placeholder}</option>
              {content.industries.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </Select>
          </FormField>
        </div>
        <div className="sm:col-span-2">
          <FormField
            label={content.fields.message.label}
            error={errors.message}
            hint={content.fields.message.hint}
            required
          >
            <Textarea
              name="message"
              rows={5}
              maxLength={2000}
              placeholder={content.fields.message.placeholder}
              value={message}
              onChange={(event) => setMessage(event.target.value)}
              disabled={pending}
              aria-invalid={Boolean(errors.message) || undefined}
            />
          </FormField>
        </div>
      </div>

      <div className="grid gap-2">
        <label htmlFor={`${idPrefix}-consent`} className="flex items-start gap-2.5 text-sm text-foreground">
          <input
            id={`${idPrefix}-consent`}
            name="consent"
            type="checkbox"
            checked={consent}
            onChange={(event) => setConsent(event.target.checked)}
            disabled={pending}
            aria-invalid={Boolean(errors.consent) || undefined}
            aria-describedby={errors.consent ? `${idPrefix}-consent-error` : undefined}
            className="mt-0.5 size-4 shrink-0 rounded-xs border border-input accent-primary"
          />
          <span>
            {content.consent.label}{" "}
            <Link
              href={content.consent.privacyHref}
              className="font-medium text-primary underline underline-offset-2 hover:text-primary-hover"
              onClick={(event) => event.stopPropagation()}
            >
              {content.consent.privacyLinkLabel}
            </Link>
          </span>
        </label>
        {errors.consent ? (
          <p id={`${idPrefix}-consent-error`} className="text-sm text-destructive">
            {errors.consent}
          </p>
        ) : null}
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <Button type="submit" size="lg" loading={pending} disabled={pending}>
          {pending ? content.pendingLabel : content.submitLabel}
        </Button>
        <span className="text-xs text-muted-foreground" aria-live="polite">
          {pending ? content.pendingLabel : ""}
        </span>
      </div>
    </form>
  );
}

function fieldErrorFor(
  content: ContactPageContent,
  field: FieldKey,
): string {
  switch (field) {
    case "name":
      return content.errors.nameRequired;
    case "businessName":
      return content.errors.businessNameRequired;
    case "email":
      return content.errors.emailInvalid;
    case "phone":
      return content.errors.phoneInvalid;
    case "industry":
      return content.errors.industryRequired;
    case "message":
      return content.errors.messageMin;
    case "consent":
      return content.errors.consentRequired;
  }
}
