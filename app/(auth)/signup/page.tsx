import React from "react";
import Link from "next/link";
import AuthForm from "@/components/forms/AuthForm";

export default function SignupPage() {
  return (
    <main className="flex-1 flex flex-col items-center justify-center px-6 py-12 max-w-lg mx-auto w-full">
      <div className="w-full bg-white dark:bg-zinc-900 border-3 border-zinc-300 dark:border-zinc-700 p-8 rounded-3xl shadow-sm flex flex-col gap-6">
        <div className="text-center flex flex-col gap-2">
          <h1 className="text-3xl font-extrabold text-blue-900 dark:text-blue-400">Create Account</h1>
          <p className="text-lg font-bold text-zinc-600 dark:text-zinc-450">
            Join us to discuss your favorite topics!
          </p>
        </div>

        <AuthForm mode="signup" />

        <div className="text-center border-t-2 border-zinc-200 dark:border-zinc-800 pt-4 mt-2">
          <p className="text-lg font-semibold text-zinc-750 dark:text-zinc-350">
            Already have an account?{" "}
            <Link
              href="/login"
              className="text-blue-800 dark:text-blue-400 font-extrabold hover:underline underline-offset-4 focus:outline-none focus:ring-3 focus:ring-amber-500/80 rounded px-1"
            >
              Sign In here
            </Link>
          </p>
        </div>
      </div>
    </main>
  );
}
