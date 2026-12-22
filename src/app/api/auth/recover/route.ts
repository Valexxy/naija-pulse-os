import bcrypt from "bcryptjs";
import crypto from "node:crypto";
import nodemailer from "nodemailer";
import { NextRequest, NextResponse } from "next/server";
import { findUserByUsername, upsertUser } from "@/lib/auth-store";
import { getIntelDb } from "@/lib/intel-db";

export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as {
      action?: "request" | "verify";
      username?: string;
      email?: string;
      code?: string;
      newPin?: string;
    };

    const rawUser = (body.username ?? "").trim();
    if (!rawUser) {
      return NextResponse.json({ error: "Enter your username or email." }, { status: 400 });
    }

    const formatted = rawUser.startsWith("@") || rawUser.includes("@") ? rawUser : `@${rawUser}`;
    const user = findUserByUsername(formatted) || findUserByUsername(rawUser);
    if (!user) {
      return NextResponse.json({ error: "Account not found." }, { status: 404 });
    }

    const db = getIntelDb();

    if (body.action === "request") {
      const targetEmail = (body.email || user.email || "").trim();
      if (!targetEmail || !targetEmail.includes("@")) {
        return NextResponse.json(
          { error: "No recovery email on file. Enter your email to receive a reset code." },
          { status: 400 }
        );
      }

      if (!user.email && targetEmail) {
        user.email = targetEmail;
        user.updatedAt = Date.now();
        upsertUser(user);
      }

      const code = String(crypto.randomInt(100000, 999999));
      const codeHash = await bcrypt.hash(code, 8);
      const expiresAt = Date.now() + 15 * 60 * 1000;

      db.prepare(
        `INSERT INTO pin_recovery_codes (username, code_hash, expires_at)
         VALUES (?, ?, ?)
         ON CONFLICT(username) DO UPDATE SET code_hash = excluded.code_hash, expires_at = excluded.expires_at`
      ).run(user.username, codeHash, expiresAt);

      const smtpHost = process.env.SMTP_HOST;
      const smtpUser = process.env.SMTP_USER;
      const smtpPass = process.env.SMTP_PASS;

      if (smtpHost && smtpUser && smtpPass) {
        const transporter = nodemailer.createTransport({
          host: smtpHost,
          port: Number(process.env.SMTP_PORT || 587),
          secure: Number(process.env.SMTP_PORT || 587) === 465,
          auth: { user: smtpUser, pass: smtpPass },
        });
        await transporter.sendMail({
          from: process.env.SMTP_FROM || `"Naija Pulse OS" <${smtpUser}>`,
          to: targetEmail,
          subject: "Naija Pulse OS — PIN Recovery Code",
          text: `Your Naija Pulse OS recovery code for ${user.username} is: ${code} (expires in 15 minutes).`,
        });
        return NextResponse.json({ ok: true, sent: true, message: `Recovery code sent to ${targetEmail}.` });
      }

      return NextResponse.json({
        ok: true,
        sent: false,
        devCode: code,
        message: `Zero-SMTP Recovery Code generated: ${code} (expires in 15 mins). Enter it below to reset your PIN.`,
      });
    }

    if (body.action === "verify") {
      const code = (body.code ?? "").trim();
      const newPin = (body.newPin ?? "").trim();
      if (code.length < 6 || newPin.length < 4) {
        return NextResponse.json({ error: "Enter the 6-digit code and a new 4+ char PIN." }, { status: 400 });
      }
      const row = db
        .prepare("SELECT code_hash, expires_at FROM pin_recovery_codes WHERE username = ? LIMIT 1")
        .get(user.username) as { code_hash: string; expires_at: number } | undefined;

      if (!row || Date.now() > row.expires_at) {
        return NextResponse.json({ error: "Recovery code expired or not found." }, { status: 400 });
      }
      const valid = await bcrypt.compare(code, row.code_hash);
      if (!valid) {
        return NextResponse.json({ error: "Invalid recovery code." }, { status: 401 });
      }
      user.passwordHash = await bcrypt.hash(newPin, 10);
      user.updatedAt = Date.now();
      upsertUser(user);
      db.prepare("DELETE FROM pin_recovery_codes WHERE username = ?").run(user.username);
      return NextResponse.json({ ok: true, message: "PIN updated! You can now sign in with your new PIN." });
    }

    return NextResponse.json({ error: "Invalid action" }, { status: 400 });
  } catch {
    return NextResponse.json({ error: "Recovery error" }, { status: 500 });
  }
}
