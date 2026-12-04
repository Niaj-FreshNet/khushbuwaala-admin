'use client';

import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { useForm, FormProvider, Controller, type FieldErrors } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { toast } from 'sonner';
import { Loader2, CheckCircle2 } from 'lucide-react';
import { z } from 'zod';

import { signUpSchema } from '@/schemas/auth.schema';
import { useRegisterMutation } from '@/redux/store/api/auth/authApi';
import AuthLayout, { authLink, authPrimaryBtn } from '@/components/Layout/AuthLayout/AuthLayout';
import FormInput from '@/components/ReusableUI/FormInput';
import { Checkbox } from '@/components/ui/checkbox';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { apiErrorMessage } from "@/lib/apiError";

type SignUpValues = z.infer<typeof signUpSchema> & { role: string };

export default function SignUp() {
  const [registerUser, { isLoading }] = useRegisterMutation();
  const router = useRouter();

  const methods = useForm<SignUpValues>({
    resolver: zodResolver(signUpSchema.extend({ role: z.string().min(1, "Please select a role") })),
    defaultValues: {
      fullName: '',
      email: '',
      phone: '',
      password: '',
      confirmPassword: '',
      role: 'INVESTOR',
      agree: false,
    },
  });

  const {
    control,
    handleSubmit,
    formState: { errors },
  } = methods;

  const onSubmit = async (data: SignUpValues) => {
    const { fullName, email, phone, password, role } = data;
    const name = fullName;

    try {
      await registerUser({ name, email, phone: phone?.trim() || undefined, password, role }).unwrap();
      toast.success('Please verify your email.');
      router.push(`/verify-email?email=${encodeURIComponent(email)}`);
    } catch (error) {
      toast.error(
        apiErrorMessage(error, 'Sign-up failed. Please try again.')
      );
    }
  };

  const onInvalid = (formErrors: FieldErrors<SignUpValues>) => {
    console.error('Validation errors:', formErrors);
    const firstError = Object.values(formErrors)[0] as { message?: string } | undefined;
    if (firstError?.message) {
      toast.error(firstError.message);
    }
  };

  return (
    <AuthLayout
      title="Create Account"
      footer={
        <>
          Already have an account?{' '}
          <Link href="/login" className={authLink}>
            Log in
          </Link>
        </>
      }
    >
      <div>
        <FormProvider {...methods}>
          <form
            onSubmit={handleSubmit(onSubmit, onInvalid)}
            className="space-y-4"
            noValidate
          >
            {/* Full Name */}
            <FormInput
              name="fullName"
              label="Full Name"
              type="text"
              placeholder="Enter your full name"
              required
            />

            {/* Email */}
            <FormInput
              name="email"
              label="Your Email"
              type="email"
              placeholder="your@email.com"
              required
            />

            {/* Mobile: optional for now; saved to the profile so it never has to be added again */}
            <FormInput
              name="phone"
              label="Mobile Number (optional)"
              type="tel"
              placeholder="01XXXXXXXXX"
            />

            {/* Role Selection Field */}
            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-gray-700">Role</label>
              <Controller
                name="role"
                control={control}
                render={({ field }) => (
                  <Select onValueChange={field.onChange} defaultValue={field.value}>
                    <SelectTrigger className="w-full bg-white text-sm">
                      <SelectValue placeholder="Select your portal role" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="INVESTOR">Investor</SelectItem>
                      <SelectItem value="SALESMAN">Salesman</SelectItem>
                      <SelectItem value="ADMIN">Admin</SelectItem>
                    </SelectContent>
                  </Select>
                )}
              />
              {errors.role && (
                <p className="text-xs text-rose-500 mt-1">
                  {errors.role.message as string}
                </p>
              )}
            </div>

            {/* Passwords (the eye is built into FormInput) */}
            <FormInput name="password" label="Password" type="password" placeholder="Enter your password" required />
            <FormInput name="confirmPassword" label="Confirm Password" type="password" placeholder="Confirm your password" required />

            {/* Terms and Conditions Checkbox */}
            <div className="pt-2">
              <div className="flex items-start gap-2.5">
                <Controller
                  name="agree"
                  control={control}
                  render={({ field }) => (
                    <Checkbox
                      id="agree"
                      checked={field.value}
                      onCheckedChange={(checked) => field.onChange(checked === true)}
                      className="mt-px h-5! w-5! min-h-0! shrink-0 rounded border-stone-300 data-[state=checked]:bg-green-600 data-[state=checked]:border-green-600 data-[state=checked]:text-white cursor-pointer"
                    />
                  )}
                />

                <label
                  htmlFor="agree"
                  className="text-xs text-stone-600 leading-5 cursor-pointer select-none"
                >
                  I agree to the{' '}
                  <Link
                    href="/terms"
                    className={authLink}
                  >
                    Terms of Service
                  </Link>{' '}
                  and{' '}
                  <Link
                    href="/privacy"
                    className={authLink}
                  >
                    Privacy Policy
                  </Link>
                </label>
              </div>

              {errors.agree && (
                <p className="text-[11px] text-red-500 mt-1 pl-7.5">
                  {errors.agree.message as string}
                </p>
              )}
            </div>

            {/* Submit Button */}
            <button
              type="submit"
              disabled={isLoading}
              className={`mt-4 ${authPrimaryBtn}`}
            >
              {isLoading ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>Creating Account...</span>
                </>
              ) : (
                <>
                  <CheckCircle2 className="w-4 h-4" />
                  <span>Create Account</span>
                </>
              )}
            </button>
          </form>
        </FormProvider>
      </div>
    </AuthLayout>
  );
}