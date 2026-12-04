// File: app/reset-password/[token]/page.tsx
'use client';

import { useRouter, useParams } from 'next/navigation';
import { resetPasswordSchema } from '@/schemas/auth.schema';
import { zodResolver } from '@hookform/resolvers/zod';
import { toast } from 'sonner';
import Link from 'next/link';
import { Loader2, ArrowRight } from 'lucide-react';
import AuthLayout, { authLink, authPrimaryBtn } from '@/components/Layout/AuthLayout/AuthLayout';
import { useForm, FormProvider } from 'react-hook-form';
import FormInput from '@/components/ReusableUI/FormInput';
import { useResetPasswordMutation } from '@/redux/store/api/auth/authApi';
import { apiErrorMessage } from "@/lib/apiError";

export default function ResetPassword() {
  const [resetPassword, { isLoading }] = useResetPasswordMutation();
  const router = useRouter();
  const methods = useForm<{ password: string; confirmPassword: string }>({
    resolver: zodResolver(resetPasswordSchema),
    defaultValues: { password: '', confirmPassword: '' },
  });
  const params = useParams();

  // Extract token from dynamic route path parameters
  const token = params?.token as string;

  const handleSubmit = async (data: { password: string; confirmPassword: string }) => {
    try {
      // Pass token and new password to your API backend slice
      await resetPassword({ token, password: data.password }).unwrap();
      toast.success('Password reset successfully! Please log in.');
      router.push('/login');
    } catch (error) {
      toast.error(apiErrorMessage(error, 'Failed to reset password.'));
    }
  };

  return (
    <AuthLayout
      title="Set a New Password"
      subtitle="Enter your new password below."
      footer={
        <>
          Back to{' '}
          <Link href="/login" className={authLink}>
            log in
          </Link>
        </>
      }
    >
      <FormProvider {...methods}>
      <form onSubmit={methods.handleSubmit(handleSubmit)} className="space-y-4" noValidate>
        {/* the eye is built into FormInput */}
        <FormInput name="password" label="New Password" type="password" placeholder="Enter new password" required />
        <FormInput name="confirmPassword" label="Confirm Password" type="password" placeholder="Confirm new password" required />

        <button type="submit" disabled={isLoading} className={`mt-4 ${authPrimaryBtn}`}>
          {isLoading ? (
            <>
              <Loader2 className="w-4 h-4 animate-spin" />
              <span>Updating Password...</span>
            </>
          ) : (
            <>
              <span>Save New Password</span>
              <ArrowRight className="w-4 h-4" />
            </>
          )}
        </button>
      </form>
      </FormProvider>
    </AuthLayout>
  );
}