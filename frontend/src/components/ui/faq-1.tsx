import React from "react";
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion";
import { cn } from "@/lib/utils";

export interface FaqItem {
  id: string;
  question: string;
  answer: string;
}

interface Faq1Props {
  title: React.ReactNode;
  faqs: FaqItem[];
  className?: string;
}

export function Faq1({ title, faqs, className }: Faq1Props) {
  return (
    <section className={cn("w-full rounded-xl border bg-card p-4 sm:p-6", className)}>
      <h2 className="mb-3 text-lg font-semibold tracking-tight text-foreground">{title}</h2>
      <Accordion defaultValue={[]} className="w-full">
        {faqs.map((faq) => (
          <AccordionItem key={faq.id} value={faq.id}>
            <AccordionTrigger className="py-4 text-left text-sm font-medium hover:no-underline">
              {faq.question}
            </AccordionTrigger>
            <AccordionContent className="max-w-4xl text-sm leading-6 text-muted-foreground">
              {faq.answer}
            </AccordionContent>
          </AccordionItem>
        ))}
      </Accordion>
    </section>
  );
}
