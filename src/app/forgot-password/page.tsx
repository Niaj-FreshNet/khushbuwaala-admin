'use client';

import { useForm, FormProvider } from 'react-hook-form';
import { forgotPasswordSchema } from '@/schemas/auth.schema';
import { zodResolver } from '@hookform/resolvers/zod';
import { toast } from 'sonner';
import Link from 'next/link';
import { Loader2, ArrowRight, ArrowLeft } from 'lucide-react';
import AuthLayout, { authLink, authPrimaryBtn } from '@/components/Layout/AuthLayout/AuthLayout';
import FormInput from '@/components/ReusableUI/FormInput';
import { useForgotPasswordMutation } from '@/redux/store/api/auth/authApi';
import { apiErrorMessage } from "@/lib/apiError";

export default function ForgotPassword() {
  const [forgotPassword, { isLoading }] = useForgotPasswordMutation();

  const methods = useForm<{ email: string }>({
    resolver: zodResolver(forgotPasswordSchema),
    defaultValues: {
      email: '',
    },
  });

  const handleSubmit = async (data: { email: string }) => {
    try {
      await forgotPassword(data).unwrap();
      toast.success('Password reset link sent to your email!');
    } catch (error) {
      toast.error(apiErrorMessage(error, 'Failed to send reset link.'));
    }
  };

  return (
    <AuthLayout
      title="Forgot Password"
      subtitle="Enter your registered email and we'll send you a link to set a new password."
      footer={
        <Link href="/login" className={`inline-flex items-center gap-1.5 ${authLink}`}>
          <ArrowLeft className="w-4 h-4" />
          <span>Back to log in</span>
        </Link>
      }
    >
      <div>
        <FormProvider {...methods}>
          <form
            onSubmit={methods.handleSubmit(handleSubmit)}
            className="space-y-4"
            noValidate
          >
            <FormInput
              name="email"
              label="Registered Email"
              type="email"
              placeholder="your@email.com"
              required
            />

            <button
              type="submit"
              disabled={isLoading}
              className={`mt-4 ${authPrimaryBtn}`}
            >
              {isLoading ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>Sending Link...</span>
                </>
              ) : (
                <>
                  <span>Send Reset Link</span>
                  <ArrowRight className="w-4 h-4" />
                </>
              )}
            </button>
          </form>
        </FormProvider>
      </div>
    </AuthLayout>
  );
}