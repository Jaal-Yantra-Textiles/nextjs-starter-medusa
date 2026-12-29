"use client"

import { useState } from "react"
import { useSearchParams } from "next/navigation"

import Register from "@modules/account/components/register"
import Login from "@modules/account/components/login"

export enum LOGIN_VIEW {
  SIGN_IN = "sign-in",
  REGISTER = "register",
}

const LoginTemplate = ({ social }: { social?: React.ReactNode }) => {
  const [currentView, setCurrentView] = useState("sign-in")
  // Set by links that want the buyer back where they were (the checkout's
  // "Have store credit? Sign in to use it").
  const redirectTo = useSearchParams().get("redirect_to")

  return (
    <div className="w-full flex justify-start px-8 py-8">
      {currentView === "sign-in" ? (
        <Login setCurrentView={setCurrentView} redirectTo={redirectTo} social={social} />
      ) : (
        <Register setCurrentView={setCurrentView} />
      )}
    </div>
  )
}

export default LoginTemplate
