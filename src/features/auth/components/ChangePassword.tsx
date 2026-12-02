import InputPassword from "./InputPassword";
import { useState } from "react";
import PasswordChanged from "./PasswordChanged";
import { useSearch } from "@tanstack/react-router";

export default function ChangePasswordComponent() {
  const [isPasswordChanged, setIsPasswordChanged] = useState(false);
  const { token } = useSearch({
    from: "/(auth)/reset-password",
  });

  return (
    <main id="main-content" className="flex w-full h-full items-center justify-center">
      {isPasswordChanged ? (
        <PasswordChanged />
      ) : (
        <InputPassword
          setisPasswordChanged={setIsPasswordChanged}
          token={token}
        />
      )}
    </main>
  );
}
