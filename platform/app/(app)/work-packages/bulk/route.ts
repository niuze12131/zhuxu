import { NextResponse } from "next/server";
import { bulkSetStatus } from "../actions";

export async function POST(req: Request) {
  const form = await req.formData();
  const result = await bulkSetStatus({}, form);
  return NextResponse.json(result);
}
