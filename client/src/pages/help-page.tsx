import { GlassCard } from "@/components/GlassCard";
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion";
import { Button } from "@/components/ui/button";
import { SEO } from "@/components/SEO";
import { MessageCircle, Mail, Phone, HelpCircle } from "lucide-react";

const faqs = [
  {
    question: "How do I apply for a job?",
    answer: "Browse available jobs, click on one that interests you, and click the 'Apply Now' button. Fill in your cover letter and submit your application."
  },
  {
    question: "How do I get paid for completed work?",
    answer: "Once your work is approved by the employer, the payment will be credited to your WorkInvest wallet. You can then withdraw to your MPesa account."
  },
  {
    question: "How long does withdrawal take?",
    answer: "MPesa withdrawals are processed instantly. You should receive your funds within a few seconds to a few minutes."
  },
  {
    question: "What types of jobs are available?",
    answer: "WorkInvest offers various digital gigs including data entry, content writing, virtual assistance, field work, and more."
  },
  {
    question: "How do I contact an employer?",
    answer: "Once your application is approved, you'll be able to communicate with the employer through the platform's messaging system."
  },
  {
    question: "What if I have a dispute with an employer?",
    answer: "Contact our support team and we'll help mediate the situation. We take disputes seriously and aim for fair resolutions."
  }
];

export default function HelpPage() {
  return (
    <>
      <SEO 
        title="Contact WorkInvest | Get Support & Partnership Info"
        description="Have questions about jobs or hiring on WorkInvest? Reach our support team for help with your account, payments, or partnership opportunities in Kenya."
        keywords="contact WorkInvest, support Kenya, help, FAQ, customer service, M-Pesa support"
        url="/help"
      />
      <div className="space-y-8">
        <div>
          <h1 className="text-3xl font-display font-bold text-white">Help & Support</h1>
          <p className="text-white/60">Get answers to common questions or reach out to us</p>
        </div>

      <div className="grid md:grid-cols-3 gap-6">
        <GlassCard className="p-6 text-center hover-elevate cursor-pointer">
          <div className="w-12 h-12 rounded-full bg-teal-500/20 flex items-center justify-center mx-auto mb-4">
            <MessageCircle className="w-6 h-6 text-teal-400" />
          </div>
          <h3 className="font-bold text-white mb-2">Live Chat</h3>
          <p className="text-white/60 text-sm">Chat with our support team</p>
        </GlassCard>

        <GlassCard className="p-6 text-center hover-elevate cursor-pointer">
          <a href="mailto:admin@workinvest.co.ke" className="block">
            <div className="w-12 h-12 rounded-full bg-purple-500/20 flex items-center justify-center mx-auto mb-4">
              <Mail className="w-6 h-6 text-purple-400" />
            </div>
            <h3 className="font-bold text-white mb-2">Email Us</h3>
            <p className="text-white/60 text-sm" data-testid="text-contact-email">admin@workinvest.co.ke</p>
          </a>
        </GlassCard>

        <GlassCard className="p-6 text-center hover-elevate cursor-pointer">
          <div className="w-12 h-12 rounded-full bg-blue-500/20 flex items-center justify-center mx-auto mb-4">
            <Phone className="w-6 h-6 text-blue-400" />
          </div>
          <h3 className="font-bold text-white mb-2">Call Us</h3>
          <p className="text-white/60 text-sm">+254 700 123 456</p>
        </GlassCard>
      </div>

      <GlassCard className="p-6">
        <div className="flex items-center gap-3 mb-6">
          <div className="w-10 h-10 rounded-full bg-primary/20 flex items-center justify-center">
            <HelpCircle className="w-5 h-5 text-primary" />
          </div>
          <h2 className="text-xl font-bold text-white">Frequently Asked Questions</h2>
        </div>

        <Accordion type="single" collapsible className="space-y-2">
          {faqs.map((faq, index) => (
            <AccordionItem key={index} value={`item-${index}`} className="border-white/10 bg-white/5 rounded-lg px-4">
              <AccordionTrigger className="text-white hover:no-underline py-4">
                {faq.question}
              </AccordionTrigger>
              <AccordionContent className="text-white/70 pb-4">
                {faq.answer}
              </AccordionContent>
            </AccordionItem>
          ))}
        </Accordion>
      </GlassCard>
      </div>
    </>
  );
}
