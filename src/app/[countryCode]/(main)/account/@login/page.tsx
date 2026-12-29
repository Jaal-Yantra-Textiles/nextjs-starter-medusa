import { Metadata } from "next"

import SocialSignIn from "@modules/account/components/social-sign-in"
import LoginTemplate from "@modules/account/templates/login-template"

export const metadata: Metadata = {
  title: "Sign in",
  description: "Sign in to your account.",
  robots: { index: false, follow: false },
}

export default function Login() {
  return <LoginTemplate social={<SocialSignIn className="mt-6" />} />
}
