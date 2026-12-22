import { redirect } from "next/navigation";
import { supabaseSSR } from "@/lib/supabase/server";
import { LoginForm } from "./LoginForm";
import { LoginChrome } from "./LoginChrome";

export const dynamic = "force-dynamic";

export default async function LoginPage() {
  // Already signed in? Don't make a judge sign in twice because they
  // reopened the app from a bookmark.
  const supabase = await supabaseSSR();
  if (supabase) {
    const { data } = await supabase.auth.getUser();
    if (data.user) redirect("/account");
  }

  return (
    <LoginChrome>
      <LoginForm />
    </LoginChrome>
  );
}

export const metadata = { title: "உள்நுழைவு · அரளிப்பட்டி பொங்கல் 2027" };
