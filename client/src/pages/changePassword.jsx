import api from "@/api";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Field, FieldError, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { Link, useLocation, useNavigate } from "react-router";
import { toast } from "sonner";
import * as zod from "zod";

const formSchema = zod.object({
  oldPassword: zod.string()
    .refine((password) => password.trim().length > 0, "Enter the current password")
    .refine((password) => {
      const presentationSequences = password.match(/[^\uFE0E\uFE0F][\uFE0E\uFE0F]/g)?.length ?? 0;
      const length = Array.from(password).length - presentationSequences;
      return length >= 8 && length <= 32;
    }, "Password must be 8 to 32 characters"),
  newPassword: zod.string()
    .refine((password) => password.trim().length > 0, "Enter a new password (not blank)")
    .refine((password) => {
      const presentationSequences = password.match(/[^\uFE0E\uFE0F][\uFE0E\uFE0F]/g)?.length ?? 0;
      const length = Array.from(password).length - presentationSequences;
      return length >= 8 && length <= 32;
    }, "New password must be 8 to 32 characters"),
  confirmNewPassword: zod.string().min(1, "Confirm the new password (not blank)"),
}).refine(({ oldPassword, newPassword, confirmNewPassword }) => newPassword.trim() !== oldPassword.trim(), {
  message: "New password must differ from current password",
  path: ["newPassword"],
})
.refine(({ oldPassword, newPassword, confirmNewPassword }) => newPassword === confirmNewPassword, {
	message: "New passwords do not match",
  	path: ["confirmNewPassword"],
});

function PageChangePassword() {
  const navigate = useNavigate();
  const { register, handleSubmit, formState: { errors, isSubmitting } } = useForm({
    resolver: zodResolver(formSchema),
    defaultValues: {
		oldPassword: "",
		newPassword: "",
		confirmNewPassword: ""
	},
  });

  async function changePassword({ oldPassword, newPassword, confirmNewPassword }) {
	const response = await api.auth.changePassword({
		currentPassword: oldPassword,
		newPassword: newPassword });
    if (response?.success) {
      toast.success(response.message);
      navigate("/");
    }
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>Update your credentials</CardTitle>
      </CardHeader>
      <CardContent>
          <form noValidate onSubmit={handleSubmit(changePassword)}>
            <FieldGroup>
              <Field data-invalid={Boolean(errors.oldPassword)}>
                <FieldLabel htmlFor="oldPassword">Current password</FieldLabel>
                <Input id="oldPassword" type="password" placeholder="currentPassword" required autoComplete="new-password"
                  aria-invalid={Boolean(errors.oldPassword)} {...register("oldPassword", { deps: "newPassword" })} />
                <FieldError errors={[errors.oldPassword]} />
              </Field>
			  <Field data-invalid={Boolean(errors.newPassword)}>
                <FieldLabel htmlFor="newPassword">New password</FieldLabel>
                <Input id="newPassword" type="password" placeholder="newPassword" required autoComplete="new-password"
                  aria-invalid={Boolean(errors.newPassword)} {...register("newPassword", { deps: "confirmNewPassword" })}
					/>
                <FieldError errors={[errors.newPassword]} />
              </Field>
              <Field data-invalid={Boolean(errors.confirmNewPassword)}>
                <FieldLabel htmlFor="confirmNewPassword">Confirm new password</FieldLabel>
                <Input id="confirmNewPassword" type="password" placeholder="newPassword" required
                  aria-invalid={Boolean(errors.confirmNewPassword)} {...register("confirmNewPassword")} />
                <FieldError errors={[errors.confirmNewPassword]} />
              </Field>
              <Button type="submit" disabled={isSubmitting}>Change password</Button>
            </FieldGroup>
          </form>
        <div className="flex flex-row justify-center items-center">
          <Button variant="link" asChild className="mt-3 px-0">
            <Link to="/">Back to Home</Link>
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}

export default PageChangePassword;
