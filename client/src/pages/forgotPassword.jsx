import api from "@/api";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Field, FieldError, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Controller, useForm } from "react-hook-form";
import * as zod from 'zod';
import { zodResolver } from "@hookform/resolvers/zod";
import "../assets/css/auth.css"
import { toast } from "sonner";
import { useEffect, useState } from "react";

function PageForgotPassword() {

  const formSchema = zod.object({
    email: zod.email("Invalid Email"),
  });
  const form = useForm({
    resolver: zodResolver(formSchema),
    mode: 'onChange',
    reValidateMode: 'onChange',
    defaultValues: {
      email: '',
    }
  });
 
  const COOLDOWN_MS = 10_000; // 10 seconds of cooldown between each button press
  const [cooldownStart, setCooldownStart] = useState(0); // timestamp of cooldown start
  const [, forceTick] = useState(0); // used for re-render

  // re-render once per second while cooldown is active
  useEffect(() => {
    if (cooldownStart === 0) return;
    const id = setInterval(() => forceTick((n) => n + 1), 1000);
    return () => clearInterval(id);
  }, [cooldownStart]);

  function startCooldown() {
    setCooldownStart(Date.now());
  }

  async function handleSubmit(data) {
    try {
      const response = await api.auth.forgotPassword({ email: data.email });
      if (response?.success) {
        toast.success("If the email is associated with an account, you will receive an inbox to change your credentials");
      }
    } catch {
      toast.error("Something went wrong. Please try again.");
    } finally {
      startCooldown();
    }
  }

  const now = Date.now();
  const remainingCooldownMs = Math.max(0, cooldownStart + COOLDOWN_MS - now);
  const inCooldown = remainingCooldownMs > 0;
  const isDisabled = form.formState.isSubmitting || inCooldown;

  return (
    <Card>
      <CardHeader>
		
        <CardTitle>Recover credentials for your account</CardTitle>
      </CardHeader>
      <CardContent>
        <form onSubmit={form.handleSubmit(handleSubmit)}>
          <FieldGroup>

            <Controller
              name='email'
              control={form.control}
              render={({ field, fieldState }) => (
                <Field data-invalid={fieldState.invalid}>
                  <FieldLabel htmlFor='email'>Email</FieldLabel>
                  <Input
                    {...field}
                    id='email'
                    type='text'
                    placeholder="email@example.com"
                    aria-invalid={fieldState.invalid} />
                  {
                    fieldState.invalid
                    &&
                    <FieldError errors={[fieldState.error]} />
                  }
                </Field>
              )} />
            <Field>
              <Button type="submit" disabled={isDisabled}>
				{form.formState.isSubmitting
					? "Sending..."
					: inCooldown
					? `Send a new mail in ${Math.floor(remainingCooldownMs / 1000)}s`
					: "Send recovery email"}
				</Button>
            </Field>
            
          </FieldGroup>
        </form>
      </CardContent>
    </Card>
  )
}

export default PageForgotPassword;
