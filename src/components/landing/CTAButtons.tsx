import Link from "next/link";
import { ArrowRight, Play } from "lucide-react";
import Button from "@/components/ui/Button";

export default function CTAButtons() {
  return (
    <div className="flex flex-wrap items-center gap-4">
      <Link href="/signup">
        <Button
          variant="primary"
          className="px-8 py-3.5 text-base"
          icon={<ArrowRight size={18} />}
        >
          Get Started
        </Button>
      </Link>

      <Button
        variant="outline"
        className="px-8 py-3.5 text-base"
        icon={
          <span className="flex h-7 w-7 items-center justify-center rounded-full border-2 border-primary">
            <Play size={12} className="ml-0.5 fill-primary text-primary" />
          </span>
        }
      >
        Watch Video
      </Button>
    </div>
  );
}
