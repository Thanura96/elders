"use client";

import React, { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useRouter } from "next/navigation";
import { SignUpFormSchema, LoginSchema } from "@/lib/validations/auth";
import { signUpAction, loginAction } from "@/app/actions/auth";
import { useToast } from "@/components/ui/toast";
import Input from "@/components/ui/input";
import Button from "@/components/ui/button";

interface AuthFormProps {
  mode: "login" | "signup";
}

export const AuthForm: React.FC<AuthFormProps> = ({ mode }) => {
  const router = useRouter();
  const { toast } = useToast();
  const [loading, setLoading] = useState(false);
  const [wantsMember, setWantsMember] = useState(true);
  const [wantsProvider, setWantsProvider] = useState(false);

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<any>({
    resolver: zodResolver(mode === "signup" ? SignUpFormSchema : LoginSchema),
    defaultValues:
      mode === "signup"
        ? { name: "", email: "", password: "" }
        : { email: "", password: "" },
  });

  const onSubmit = async (data: any) => {
    if (mode === "signup" && !wantsMember && !wantsProvider) {
      toast("Choose at least one: discover people, or offer your knowledge.", "error");
      return;
    }
    setLoading(true);
    const formData = new FormData();
    formData.append("email", data.email);
    formData.append("password", data.password);

    if (mode === "signup") {
      formData.append("name", data.name);
      formData.append("wantsMember", String(wantsMember));
      formData.append("wantsProvider", String(wantsProvider));
    }

    try {
      const result =
        mode === "signup" ? await signUpAction(formData) : await loginAction(formData);

      if (result?.error) {
        toast(result.error, "error");
      } else {
        toast(
          mode === "signup" ? "Welcome to Connected!" : "Successfully signed in!",
          "success"
        );
        router.refresh();
        setTimeout(() => {
          router.push(mode === "signup" ? "/onboarding" : "/explore");
        }, 800);
      }
    } catch (err) {
      console.error(err);
      toast("Something went wrong. Please try again.", "error");
    } finally {
      setLoading(false);
    }
  };

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="w-full flex flex-col gap-6">
      {mode === "signup" && (
        <Input
          label="Your Name"
          placeholder="Enter your full name"
          error={errors.name?.message as string}
          {...register("name")}
          disabled={loading}
        />
      )}

      <Input
        label="Email Address"
        type="email"
        placeholder="name@example.com"
        error={errors.email?.message as string}
        {...register("email")}
        disabled={loading}
      />

      <Input
        label="Password"
        type="password"
        placeholder="Enter your password"
        error={errors.password?.message as string}
        {...register("password")}
        disabled={loading}
      />

      {mode === "signup" && (
        <div className="flex flex-col gap-3">
          <span className="text-lg font-bold text-zinc-900 dark:text-zinc-100">
            How do you want to use Connected?
          </span>
          <p className="text-base font-semibold text-zinc-600">
            You can choose one or both. You can change this later.
          </p>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <button
              type="button"
              onClick={() => setWantsMember((v) => !v)}
              aria-pressed={wantsMember}
              className={`p-5 rounded-xl border-3 text-left transition-all focus:outline-none focus:ring-4 focus:ring-amber-500/80 cursor-pointer min-h-[88px] ${
                wantsMember
                  ? "bg-blue-50 border-blue-800 text-blue-900 font-bold dark:bg-blue-950/20 dark:text-blue-200 dark:border-blue-500"
                  : "bg-white border-zinc-400 text-zinc-900 hover:border-zinc-500 font-semibold dark:bg-zinc-900 dark:border-zinc-700 dark:text-zinc-200"
              }`}
            >
              <span className="block text-xl font-bold">Discover people</span>
              <span className="block text-sm mt-1 opacity-85">
                Find someone to meet around shared interests (Member).
              </span>
            </button>

            <button
              type="button"
              onClick={() => setWantsProvider((v) => !v)}
              aria-pressed={wantsProvider}
              className={`p-5 rounded-xl border-3 text-left transition-all focus:outline-none focus:ring-4 focus:ring-amber-500/80 cursor-pointer min-h-[88px] ${
                wantsProvider
                  ? "bg-blue-50 border-blue-800 text-blue-900 font-bold dark:bg-blue-950/20 dark:text-blue-200 dark:border-blue-500"
                  : "bg-white border-zinc-400 text-zinc-900 hover:border-zinc-500 font-semibold dark:bg-zinc-900 dark:border-zinc-700 dark:text-zinc-200"
              }`}
            >
              <span className="block text-xl font-bold">Offer your knowledge</span>
              <span className="block text-sm mt-1 opacity-85">
                Share skills or companionship around interests (Provider).
              </span>
            </button>
          </div>
          {errors.wantsMember && (
            <span className="text-base font-bold text-red-700" role="alert">
              {(errors.wantsMember.message as string) ||
                "Choose at least one option."}
            </span>
          )}
        </div>
      )}

      <Button type="submit" size="lg" className="w-full mt-2" disabled={loading}>
        {loading
          ? "Please wait..."
          : mode === "signup"
            ? "Create Account"
            : "Sign In"}
      </Button>
    </form>
  );
};

export default AuthForm;
