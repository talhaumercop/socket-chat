"use client";

import { Chrome } from "lucide-react";
import { handleGoogleSignIn } from "../components/sign-in-server"; // ✅ import from server file

export default function SignInFormClient() {
  return (
    <div className="w-full max-w-md border rounded-xl shadow-md p-6 bg-white dark:bg-neutral-900">
      <div className="text-center mb-4">
        <h2 className="text-2xl font-bold">Sign In</h2>
        <p className="text-gray-500 text-sm">Choose your preferred sign-in method</p>
      </div>

      <div className="grid gap-4">
        <form action={handleGoogleSignIn}>
          <button
            type="submit"
            className="flex items-center justify-center w-full border border-gray-300 rounded-lg px-4 py-2 hover:bg-gray-100 dark:hover:bg-neutral-800 transition"
          >
            <Chrome className="mr-2 h-4 w-4" />
            <span>Sign in with Google</span>
          </button>
        </form>
      </div>

      <div className="mt-6 text-center text-sm text-gray-500">
        <p>
          By signing in, you agree to our{" "}
          <a href="#" className="underline hover:text-blue-600">Terms of Service</a>{" "}
          and{" "}
          <a href="#" className="underline hover:text-blue-600">Privacy Policy</a>.
        </p>
      </div>
    </div>
  );
}
