import type { Metadata } from "next";
import { Poppins, Geist_Mono } from "next/font/google";
import "./globals.css";
import { ToastContainer } from "@/components/ui/toast";
import { DemoNotice } from "@/components/demo/demo-notice";

// Poppins matches iba.edu.pk
const poppins = Poppins({
    variable: "--font-poppins",
    subsets: ["latin"],
    weight: ["400", "500", "600", "700"],
});

const geistMono = Geist_Mono({
    variable: "--font-geist-mono",
    subsets: ["latin"],
});

export const metadata: Metadata = {
    title: "Event Management System",
    description: "Find, follow and run campus society events.",
};

export default function RootLayout({
    children,
}: Readonly<{
    children: React.ReactNode;
}>) {
    return (
        <html lang="en">
            <body
                className={`${poppins.variable} font-sans ${geistMono.variable} antialiased`}
                style={{ margin: 0, color: "black" }}
            >
                <ToastContainer />
                {children}
                <DemoNotice />
            </body>
        </html>
    );
}
