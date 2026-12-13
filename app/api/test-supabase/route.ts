import { NextResponse } from "next/server";
import { supabase } from "@/lib/supabase";

export async function GET() {
  const { data, error } = await supabase
    .from("locations")
    .select("name, province")
    .order("name");

  if (error) {
    return NextResponse.json({ connected: false, message: error.message });
  }

  return NextResponse.json({
    connected: true,
    total: data.length,
    locations: data,
  });
}