"use client";

import React, { useState } from "react";
import { useForm, Controller } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useRouter } from "next/navigation";
import { useSession } from "next-auth/react";
import { OnboardingSchema } from "@/lib/validations/auth";
import { updateOnboardingAction } from "@/app/actions/user";
import { useToast } from "@/components/ui/toast";
import Button from "@/components/ui/button";
import TopicSelector from "@/components/forms/TopicSelector";
import { COMMON_LANGUAGES } from "@/constants/topics";
import { isProvider } from "@/lib/capabilities";

interface OnboardingFormProps {
  user: {
    name?: string | null;
    role?: "MEMBER" | "PROVIDER" | "ADMIN";
    capabilities?: string[];
  };
}

export default function OnboardingForm({ user }: OnboardingFormProps) {
  const router = useRouter();
  const { toast } = useToast();
  const { update } = useSession();
  const [loading, setLoading] = useState(false);

  const {
    register,
    handleSubmit,
    control,
    formState: { errors },
  } = useForm({
    resolver: zodResolver(OnboardingSchema),
    defaultValues: {
      bio: "",
      topics: [] as string[],
      languages: [] as string[],
      location: "",
      availabilityNote: "",
      image: "",
      contactPhone: "",
      contactWhatsApp: "",
    },
  });

  const onSubmit = async (data: {
    bio: string;
    topics: string[];
    languages?: string[];
    location?: string;
    availabilityNote?: string;
    image?: string;
    contactPhone: string;
    contactWhatsApp?: string;
  }) => {
    setLoading(true);
    const formData = new FormData();
    formData.append("bio", data.bio);
    formData.append("topics", JSON.stringify(data.topics));
    formData.append("languages", JSON.stringify(data.languages || []));
    formData.append("location", data.location || "");
    formData.append("availabilityNote", data.availabilityNote || "");
    formData.append("image", data.image || "");
    formData.append("contactPhone", data.contactPhone);
    formData.append("contactWhatsApp", data.contactWhatsApp || "");

    try {
      const result = await updateOnboardingAction(formData);

      if (result.error) {
        toast(result.error, "error");
      } else {
        toast("Profile completed! Welcome to Connected.", "success");
        await update({
          bio: data.bio,
          topics: data.topics,
          image: data.image,
        });
        router.refresh();
        setTimeout(() => router.push(isProvider(user) ? "/offer" : "/explore"), 800);
      }
    } catch (err) {
      console.error(err);
      toast("An error occurred. Please try again.", "error");
    } finally {
      setLoading(false);
    }
  };

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="w-full flex flex-col gap-6 text-left">
      <div className="flex flex-col gap-2">
        <label htmlFor="bio" className="text-xl font-bold text-zinc-900">
          Short biography
        </label>
        <textarea
          id="bio"
          placeholder="Share a little about yourself and the interests you enjoy talking about."
          disabled={loading}
          className={`w-full rounded-xl border-3 bg-white px-4 py-3.5 text-lg font-semibold min-h-[140px] focus:outline-none focus:ring-4 focus:ring-amber-500/80 ${
            errors.bio ? "border-red-600" : "border-zinc-400 focus:border-blue-700"
          }`}
          {...register("bio")}
        />
        {errors.bio && (
          <span className="text-base font-bold text-red-700" role="alert">
            {errors.bio.message as string}
          </span>
        )}
      </div>

      <Controller
        name="topics"
        control={control}
        render={({ field }) => (
          <TopicSelector
            value={field.value}
            onChange={field.onChange}
            error={errors.topics?.message as string}
          />
        )}
      />

      <Controller
        name="languages"
        control={control}
        render={({ field }) => (
          <TopicSelector
            value={field.value ?? []}
            onChange={field.onChange}
            topics={[...COMMON_LANGUAGES]}
            label="Languages you are comfortable with:"
          />
        )}
      />

      <div className="flex flex-col gap-2">
        <label htmlFor="location" className="text-xl font-bold">
          General location (city or region)
        </label>
        <input
          id="location"
          placeholder="e.g. Colombo"
          disabled={loading}
          className="w-full rounded-xl border-3 border-zinc-400 px-4 py-3.5 text-lg font-semibold focus:outline-none focus:ring-4 focus:ring-amber-500/80"
          {...register("location")}
        />
        <p className="text-sm font-semibold text-zinc-500">
          Never share your home address or exact GPS location.
        </p>
      </div>

      {isProvider(user) && (
        <div className="flex flex-col gap-2">
          <label htmlFor="availabilityNote" className="text-xl font-bold">
            Availability note
          </label>
          <textarea
            id="availabilityNote"
            placeholder="e.g. Weekends afternoons, or evenings after 6pm"
            disabled={loading}
            className="w-full rounded-xl border-3 border-zinc-400 px-4 py-3.5 text-lg font-semibold min-h-[100px] focus:outline-none focus:ring-4 focus:ring-amber-500/80"
            {...register("availabilityNote")}
          />
        </div>
      )}

      <div className="p-5 rounded-2xl border-2 border-blue-200 bg-blue-50 flex flex-col gap-4">
        <div>
          <h2 className="text-xl font-black text-blue-950">Private meeting contact</h2>
          <p className="text-base font-semibold text-blue-900 mt-1">
            Shared only with your booking partner after payment is confirmed. Never shown on
            Discover People or public profiles.
          </p>
        </div>
        <div className="flex flex-col gap-2">
          <label htmlFor="contactPhone" className="text-lg font-bold text-blue-950">
            Mobile phone (required)
          </label>
          <input
            id="contactPhone"
            type="tel"
            autoComplete="tel"
            placeholder="+94771234567"
            disabled={loading}
            className={`w-full rounded-xl border-3 bg-white px-4 py-3.5 text-lg font-semibold min-h-[56px] focus:outline-none focus:ring-4 focus:ring-amber-500/80 ${
              errors.contactPhone ? "border-red-600" : "border-zinc-400"
            }`}
            {...register("contactPhone")}
          />
          {errors.contactPhone && (
            <span className="text-base font-bold text-red-700" role="alert">
              {errors.contactPhone.message as string}
            </span>
          )}
        </div>
        <div className="flex flex-col gap-2">
          <label htmlFor="contactWhatsApp" className="text-lg font-bold text-blue-950">
            WhatsApp (optional)
          </label>
          <input
            id="contactWhatsApp"
            type="tel"
            placeholder="+94771234567"
            disabled={loading}
            className="w-full rounded-xl border-3 border-zinc-400 bg-white px-4 py-3.5 text-lg font-semibold min-h-[56px] focus:outline-none focus:ring-4 focus:ring-amber-500/80"
            {...register("contactWhatsApp")}
          />
        </div>
      </div>

      <div className="flex flex-col gap-2 p-5 rounded-2xl border-2 border-zinc-200 bg-zinc-50">
        <span className="text-lg font-bold">Profile photo</span>
        <p className="text-base font-semibold text-zinc-600">
          You can add a photo from your profile later. A friendly default is used for now.
        </p>
      </div>

      <Button type="submit" size="lg" className="w-full mt-4" disabled={loading}>
        {loading ? "Saving profile..." : "Complete setup"}
      </Button>
    </form>
  );
}
