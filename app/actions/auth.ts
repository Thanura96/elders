"use server";

import { prisma } from "@/lib/prisma";
import bcrypt from "bcryptjs";
import { signIn } from "@/lib/auth";
import { SignUpSchema } from "@/lib/validations/auth";
import { capabilitiesFromSignup } from "@/lib/capabilities";

export async function signUpAction(formData: FormData) {
  const name = formData.get("name") as string;
  const email = formData.get("email") as string;
  const password = formData.get("password") as string;
  const wantsMember = formData.get("wantsMember") !== "false";
  const wantsProvider = formData.get("wantsProvider") === "true";

  const validation = SignUpSchema.safeParse({
    name,
    email,
    password,
    wantsMember,
    wantsProvider,
  });
  if (!validation.success) {
    return {
      error: validation.error.issues[0].message,
    };
  }

  const { role, capabilities } = capabilitiesFromSignup(
    validation.data.wantsMember,
    validation.data.wantsProvider
  );

  try {
    const existingUser = await prisma.user.findUnique({
      where: { email },
    });

    if (existingUser) {
      return { error: "An account with this email already exists." };
    }

    const hashedPassword = await bcrypt.hash(password, 12);

    await prisma.user.create({
      data: {
        name,
        email,
        password: hashedPassword,
        role,
        capabilities,
        topics: [],
        languages: [],
      },
    });

    try {
      await signIn("credentials", {
        email,
        password,
        redirect: false,
      });
      return { success: true };
    } catch (authErr: unknown) {
      const err = authErr as { name?: string; message?: string };
      if (err.name === "NextNavigationError" || err.message?.includes("NEXT_REDIRECT")) {
        throw authErr;
      }
      return { success: true, warning: "Account created but automatic login failed. Please sign in." };
    }
  } catch (error: unknown) {
    const err = error as { message?: string };
    if (err.message?.includes("NEXT_REDIRECT")) {
      throw error;
    }
    console.error("Signup error:", error);
    return { error: "Something went wrong during registration. Please try again." };
  }
}

export async function loginAction(formData: FormData) {
  const email = formData.get("email") as string;
  const password = formData.get("password") as string;

  if (!email || !password) {
    return { error: "Email and password are required." };
  }

  const { checkRateLimit } = await import("@/lib/rate-limit");
  const rate = checkRateLimit(`login:${email.toLowerCase()}`, 20, 15 * 60 * 1000);
  if (!rate.allowed) {
    return { error: "Too many sign-in attempts. Please wait and try again." };
  }

  try {
    await signIn("credentials", {
      email,
      password,
      redirect: false,
    });
    return { success: true };
  } catch (error: unknown) {
    const err = error as { name?: string; message?: string; type?: string };
    if (err.name === "NextNavigationError" || err.message?.includes("NEXT_REDIRECT")) {
      throw error;
    }
    if (err.type === "CredentialsSignin" || err.message?.includes("CredentialsSignin")) {
      return { error: "Invalid email or password." };
    }
    console.error("Login action error:", error);
    return { error: "Invalid email or password." };
  }
}
