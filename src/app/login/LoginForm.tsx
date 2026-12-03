'use client';

import { useEffect, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { useDispatch } from 'react-redux';
import Link from 'next/link';
import { useForm, FormProvider } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { jwtDecode } from 'jwt-decode';
import { toast } from 'sonner';
import { Eye, EyeOff, Loader2, ArrowRight, ShieldCheck } from 'lucide-react';

import { loginSchema } from '@/schemas/auth.schema';
import { TUser } from '@/types/auth.types';
import FormInput from '@/components/ReusableUI/FormInput';
import { useLogInMutation } from '@/redux/store/api/auth/authApi';
import { setUser } from '@/redux/store/features/auth/authSlice';
import { apiErrorMessage } from "@/lib/apiError";
import { renewAccessToken, saveAccessToken } from '@/lib/session';

export default function LoginForm() {
    const searchParams = useSearchParams();
    const [showPassword, setShowPassword] = useState(false);
    const [logIn, { isLoading }] = useLogInMutation();
    const router = useRouter();
    const dispatch = useDispatch();

    // Only allow paths inside this app (a full URL here could send users to another site).
    const rawRedirect = searchParams.get('redirect');
    const redirect = rawRedirect && rawRedirect.startsWith('/') && !rawRedirect.startsWith('//') ? rawRedirect : null;
    const sessionExpired = searchParams.get('expired') === '1';

    const homeFor = (role?: string) =>
        role === 'INVESTOR' ? '/investor' : role === 'SALESMAN' ? '/sales/add-sales' : '/';

    // Still signed in underneath (the long-lived cookie)? Then go straight in, no password.
    const [checkingSession, setCheckingSession] = useState(true);
    useEffect(() => {
        let cancelled = false;
        (async () => {
            const token = await renewAccessToken();
            if (cancelled) return;
            if (token) {
                try {
                    const decoded = jwtDecode<TUser>(token);
                    const role = decoded?.role?.toUpperCase();
                    if (role === 'ADMIN' || role === 'SUPER_ADMIN' || role === 'SALESMAN' || role === 'INVESTOR') {
                        dispatch(setUser({ user: decoded, accessToken: token }));
                        router.replace(redirect || homeFor(role));
                        return;
                    }
                } catch {
                    /* fall through to the form */
                }
            }
            setCheckingSession(false);
        })();
        return () => {
            cancelled = true;
        };
        // once, when the page opens
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    const methods = useForm<{ email: string; password: string }>({
        resolver: zodResolver(loginSchema),
        defaultValues: {
            email: '',
            password: '',
        },
    });

    const handleSubmit = async (data: { email: string; password: string }) => {
        try {
            const res = await logIn(data).unwrap();
            const accessToken = res?.data?.accessToken;

            if (!accessToken) {
                throw new Error('Token missing');
            }

            const decoded = jwtDecode<TUser>(accessToken);
            const role = decoded?.role?.toUpperCase();
            const hasPortalAccess = role === 'ADMIN' || role === 'SUPER_ADMIN' || role === 'SALESMAN' || role === 'INVESTOR';

            if (!hasPortalAccess) {
                toast.error('Access denied. Portal privileges required.');
                return;
            }

            // Host-only cookie: stays on admin.khushbuwaala.com. (It used to be set for all of
            // .khushbuwaala.com, which sent staff tokens to the shop and the sgtm tag server.)
            saveAccessToken(accessToken);

            dispatch(setUser({ user: decoded, accessToken }));

            toast.success(`Welcome back, ${role.replace('_', ' ')}!`, { duration: 1000 });

            // 🎯 Role-based redirection path logic
            const targetPath = redirect || homeFor(role);

            router.push(targetPath);
            router.refresh();

        } catch (error) {
            toast.error(
                apiErrorMessage(error, 'Login failed. Please check your credentials.')
            );
        }
    };

    return (
        <div className="min-h-screen w-full flex items-center justify-center bg-stone-100/60 px-4 py-12">
            <div className="w-full max-w-md">
                <div className="bg-white rounded-2xl shadow-xl border border-stone-200/80 p-8 sm:p-10">

                    {/* Admin Portal Header Branding */}
                    <div className="text-center mb-8">
                        <div className="inline-flex items-center justify-center w-12 h-12 rounded-xl bg-green-50 text-green-600 mb-3 shadow-inner">
                            <ShieldCheck className="w-6 h-6" />
                        </div>
                        <h1 className="text-2xl font-bold tracking-tight text-stone-900 font-serif">
                            Admin Portal
                        </h1>
                    </div>

                    {sessionExpired && (
                        <p role="status" className="mb-4 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-800">
                            Your session ended. Please log in again — you&apos;ll go straight back to where you were.
                        </p>
                    )}

                    {checkingSession ? (
                        <div role="status" className="flex flex-col items-center gap-2 py-10 text-sm text-stone-500">
                            <Loader2 className="h-6 w-6 animate-spin text-emerald-700" />
                            Signing you in…
                        </div>
                    ) : (
                    <FormProvider {...methods}>
                        <form
                            onSubmit={methods.handleSubmit(handleSubmit)}
                            className="space-y-4"
                            noValidate
                        >
                            {/* Email Field */}
                            <FormInput
                                name="email"
                                label="Email"
                                type="email"
                                placeholder="admin@khushbuwaala.com"
                                required
                            />

                            {/* Password Field */}
                            <div>
                                <div className="relative">
                                    <FormInput
                                        name="password"
                                        label="Password"
                                        type={showPassword ? 'text' : 'password'}
                                        placeholder="Enter your password"
                                        required
                                    />
                                    <button
                                        type="button"
                                        onClick={() => setShowPassword(!showPassword)}
                                        tabIndex={-1}
                                        className="absolute right-3.5 top-8.5 text-stone-400 hover:text-stone-600 transition-colors p-1"
                                        aria-label={showPassword ? 'Hide password' : 'Show password'}
                                    >
                                        {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                                    </button>
                                </div>

                                <div className="flex justify-end mt-2">
                                    <Link
                                        href="/forgot-password"
                                        className="text-xs font-medium text-orange-600 hover:text-orange-700 hover:underline transition-colors"
                                    >
                                        Forgot your password?
                                    </Link>
                                </div>
                            </div>

                            {/* Submit Button */}
                            <button
                                type="submit"
                                disabled={isLoading}
                                className="w-full mt-2 flex items-center justify-center gap-2 py-3 px-4 rounded-xl text-sm font-semibold text-white bg-green-600 hover:bg-green-700 active:scale-[0.99] transition-all shadow-md shadow-green-600/20 disabled:opacity-70 disabled:cursor-not-allowed cursor-pointer"
                            >
                                {isLoading ? (
                                    <>
                                        <Loader2 className="w-4 h-4 animate-spin" />
                                        <span>Authenticating...</span>
                                    </>
                                ) : (
                                    <>
                                        <span>Sign In</span>
                                        <ArrowRight className="w-4 h-4" />
                                    </>
                                )}
                            </button>
                        </form>
                    </FormProvider>
                    )}

                    {/* Footer / Sign Up Option */}
                    <div className="mt-8 pt-6 border-t border-stone-100 text-center">
                        <p className="text-xs text-stone-500">
                            Don&apos;t have an account?{' '}
                            <Link
                                href="/sign-up"
                                className="font-bold text-blue-600 hover:text-blue-700 hover:underline transition-colors"
                            >
                                Create account
                            </Link>
                        </p>
                    </div>
                </div>
            </div>
        </div>
    );
}