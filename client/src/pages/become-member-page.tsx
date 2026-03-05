import { useAuth } from "@/hooks/use-auth";
import { useLocation, Link } from "wouter";
import { SEO } from "@/components/SEO";
import { motion } from "framer-motion";
import {
  Briefcase, Users, Wallet, TrendingUp, Shield, Star,
  CheckCircle, ArrowRight, Smartphone, Globe, Clock,
  Award, Zap, Heart, ChevronRight, MapPin
} from "lucide-react";
import { Button } from "@/components/ui/button";

const fadeUp = {
  hidden: { opacity: 0, y: 30 },
  visible: (i: number) => ({
    opacity: 1,
    y: 0,
    transition: { duration: 0.6, delay: i * 0.1, ease: "easeOut" }
  })
};

const plans = [
  {
    name: "Job Seeker",
    role: "seeker",
    price: "Free",
    subtitle: "Find work & earn money",
    accent: "from-teal-500 to-cyan-500",
    shadow: "shadow-teal-500/20",
    features: [
      "Browse unlimited job listings",
      "Apply to any open position",
      "M-Pesa wallet integration",
      "Real-time notifications",
      "Track applications & earnings",
      "Build your professional profile",
    ],
  },
  {
    name: "Employer",
    role: "employer",
    price: "Free",
    subtitle: "Post jobs & hire talent",
    accent: "from-primary to-purple-500",
    shadow: "shadow-primary/20",
    popular: true,
    features: [
      "Post unlimited job listings",
      "Access verified talent pool",
      "Escrow payment protection",
      "Review & approve submissions",
      "Manage your team efficiently",
      "Dashboard analytics & insights",
    ],
  },
];

const benefits = [
  { icon: Shield, title: "Secure Payments", desc: "Escrow-protected transactions ensure your money is safe until work is verified and approved." },
  { icon: Smartphone, title: "M-Pesa Integration", desc: "Withdraw earnings directly to your M-Pesa account. No bank account needed." },
  { icon: Globe, title: "Kenya-Wide Access", desc: "Find opportunities across Nairobi, Mombasa, Kisumu, and all major cities in Kenya." },
  { icon: Clock, title: "Flexible Work", desc: "Choose casual, professional, or contract jobs that fit your schedule and skillset." },
  { icon: Award, title: "Build Reputation", desc: "Grow your profile with completed jobs and positive reviews from employers." },
  { icon: Zap, title: "Instant Matching", desc: "Get matched to relevant opportunities quickly with our smart job categories." },
];

const steps = [
  { number: "01", title: "Create Account", desc: "Sign up for free as a job seeker or employer. It only takes 30 seconds." },
  { number: "02", title: "Complete Profile", desc: "Add your skills, experience, and M-Pesa number for seamless payments." },
  { number: "03", title: "Start Working", desc: "Browse jobs and apply, or post tasks and hire talent. It's that simple." },
  { number: "04", title: "Get Paid", desc: "Receive payments securely through our escrow system directly to M-Pesa." },
];

const testimonials = [
  { name: "Grace M.", location: "Nairobi", role: "Job Seeker", text: "WorkInvest helped me find freelance data entry jobs that fit around my studies. I've earned over KES 50,000 in just two months!", rating: 5 },
  { name: "James K.", location: "Mombasa", role: "Employer", text: "Finding reliable workers for short-term projects used to be a nightmare. WorkInvest makes it easy and the escrow system gives me peace of mind.", rating: 5 },
  { name: "Amina W.", location: "Kisumu", role: "Job Seeker", text: "The M-Pesa integration is a game-changer. I get paid directly to my phone within minutes of job approval. Love this platform!", rating: 5 },
];

export default function BecomeMemberPage() {
  const { user } = useAuth();
  const [, setLocation] = useLocation();

  return (
    <>
      <SEO
        title="Become a Member | WorkInvest - Join Kenya's Leading Gig Platform"
        description="Join WorkInvest for free. Find digital jobs, hire professionals, and get paid via M-Pesa. Kenya's most trusted gig economy platform for seekers and employers."
        keywords="join WorkInvest, become member, Kenya jobs, gig economy Kenya, M-Pesa jobs, freelance Kenya, hire talent Kenya"
        url="/become-member"
      />

      <div className="min-h-screen">
        <section className="relative overflow-hidden py-20 sm:py-28 lg:py-36">
          <div className="absolute inset-0">
            <div className="absolute top-10 left-10 w-96 h-96 bg-primary/20 rounded-full blur-3xl animate-pulse" />
            <div className="absolute bottom-10 right-10 w-80 h-80 bg-secondary/15 rounded-full blur-3xl animate-pulse" style={{ animationDelay: "1.5s" }} />
            <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[600px] h-[600px] bg-accent/10 rounded-full blur-3xl" />
          </div>

          <div className="relative z-10 max-w-5xl mx-auto px-4 sm:px-6 text-center">
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.7 }}
            >
              <div className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-white/5 border border-white/10 text-white/70 text-sm mb-8 backdrop-blur-sm" data-testid="badge-join">
                <Heart className="w-4 h-4 text-pink-400" />
                Join 10,000+ members across Kenya
              </div>

              <h1 className="text-4xl sm:text-5xl lg:text-6xl font-display font-bold text-white leading-tight mb-6">
                Your Career,{" "}
                <span className="bg-clip-text text-transparent bg-gradient-to-r from-teal-400 via-primary to-purple-400">
                  Your Rules
                </span>
              </h1>

              <p className="text-lg sm:text-xl text-white/60 max-w-2xl mx-auto mb-10 leading-relaxed">
                Whether you're looking for work or hiring talent, WorkInvest connects you with opportunities across Kenya. Secure payments, real results.
              </p>

              <div className="flex flex-col sm:flex-row gap-4 justify-center">
                <Button
                  size="lg"
                  className="glass-button text-base px-8 py-6 rounded-xl"
                  onClick={() => setLocation(user ? "/dashboard" : "/auth")}
                  data-testid="button-get-started"
                >
                  Get Started Free
                  <ArrowRight className="w-5 h-5 ml-2" />
                </Button>
                <Button
                  size="lg"
                  variant="outline"
                  className="border-white/20 text-white bg-white/5 backdrop-blur-sm px-8 py-6 rounded-xl"
                  onClick={() => {
                    document.getElementById("how-it-works")?.scrollIntoView({ behavior: "smooth" });
                  }}
                  data-testid="button-learn-more"
                >
                  Learn More
                </Button>
              </div>
            </motion.div>
          </div>
        </section>

        <section className="py-16 sm:py-24 relative" data-testid="section-stats">
          <div className="max-w-5xl mx-auto px-4 sm:px-6">
            <div className="grid grid-cols-2 md:grid-cols-4 gap-6">
              {[
                { value: "5,000+", label: "Active Jobs" },
                { value: "10,000+", label: "Members" },
                { value: "KES 2M+", label: "Paid Out" },
                { value: "47", label: "Counties Covered" },
              ].map((stat, i) => (
                <motion.div
                  key={stat.label}
                  custom={i}
                  initial="hidden"
                  whileInView="visible"
                  viewport={{ once: true, margin: "-50px" }}
                  variants={fadeUp}
                  className="text-center p-6 rounded-2xl bg-white/[0.03] backdrop-blur-sm border border-white/10"
                  data-testid={`stat-${stat.label.toLowerCase().replace(/\s+/g, "-")}`}
                >
                  <p className="text-3xl sm:text-4xl font-bold bg-clip-text text-transparent bg-gradient-to-r from-teal-400 to-primary">{stat.value}</p>
                  <p className="text-white/50 text-sm mt-1">{stat.label}</p>
                </motion.div>
              ))}
            </div>
          </div>
        </section>

        <section className="py-16 sm:py-24" data-testid="section-benefits">
          <div className="max-w-5xl mx-auto px-4 sm:px-6">
            <motion.div
              initial="hidden"
              whileInView="visible"
              viewport={{ once: true, margin: "-50px" }}
              variants={fadeUp}
              custom={0}
              className="text-center mb-16"
            >
              <h2 className="text-3xl sm:text-4xl font-display font-bold text-white mb-4">
                Why Choose WorkInvest?
              </h2>
              <p className="text-white/50 text-lg max-w-xl mx-auto">
                Built for Kenya's digital workforce with features that matter most to you.
              </p>
            </motion.div>

            <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-5">
              {benefits.map((benefit, i) => (
                <motion.div
                  key={benefit.title}
                  custom={i}
                  initial="hidden"
                  whileInView="visible"
                  viewport={{ once: true, margin: "-50px" }}
                  variants={fadeUp}
                  className="group p-6 rounded-2xl bg-white/[0.03] backdrop-blur-sm border border-white/10 transition-all duration-300 hover:bg-white/[0.06] hover:border-white/20"
                  data-testid={`benefit-${benefit.title.toLowerCase().replace(/\s+/g, "-")}`}
                >
                  <div className="w-12 h-12 rounded-xl bg-gradient-to-br from-primary/30 to-secondary/30 flex items-center justify-center mb-4 group-hover:scale-110 transition-transform">
                    <benefit.icon className="w-6 h-6 text-white" />
                  </div>
                  <h3 className="text-lg font-semibold text-white mb-2">{benefit.title}</h3>
                  <p className="text-white/50 text-sm leading-relaxed">{benefit.desc}</p>
                </motion.div>
              ))}
            </div>
          </div>
        </section>

        <section id="how-it-works" className="py-16 sm:py-24 relative" data-testid="section-how-it-works">
          <div className="absolute inset-0 bg-gradient-to-b from-transparent via-primary/5 to-transparent" />
          <div className="relative max-w-5xl mx-auto px-4 sm:px-6">
            <motion.div
              initial="hidden"
              whileInView="visible"
              viewport={{ once: true, margin: "-50px" }}
              variants={fadeUp}
              custom={0}
              className="text-center mb-16"
            >
              <h2 className="text-3xl sm:text-4xl font-display font-bold text-white mb-4">
                How It Works
              </h2>
              <p className="text-white/50 text-lg max-w-xl mx-auto">
                Get started in minutes. No complicated setup, no hidden fees.
              </p>
            </motion.div>

            <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-6">
              {steps.map((step, i) => (
                <motion.div
                  key={step.number}
                  custom={i}
                  initial="hidden"
                  whileInView="visible"
                  viewport={{ once: true, margin: "-50px" }}
                  variants={fadeUp}
                  className="relative p-6 rounded-2xl bg-white/[0.03] backdrop-blur-sm border border-white/10"
                  data-testid={`step-${step.number}`}
                >
                  <span className="text-5xl font-display font-bold bg-clip-text text-transparent bg-gradient-to-b from-white/20 to-white/5">{step.number}</span>
                  <h3 className="text-lg font-semibold text-white mt-3 mb-2">{step.title}</h3>
                  <p className="text-white/50 text-sm leading-relaxed">{step.desc}</p>
                  {i < steps.length - 1 && (
                    <div className="hidden lg:block absolute top-1/2 -right-3 z-10">
                      <ChevronRight className="w-6 h-6 text-white/20" />
                    </div>
                  )}
                </motion.div>
              ))}
            </div>
          </div>
        </section>

        <section className="py-16 sm:py-24" data-testid="section-plans">
          <div className="max-w-4xl mx-auto px-4 sm:px-6">
            <motion.div
              initial="hidden"
              whileInView="visible"
              viewport={{ once: true, margin: "-50px" }}
              variants={fadeUp}
              custom={0}
              className="text-center mb-16"
            >
              <h2 className="text-3xl sm:text-4xl font-display font-bold text-white mb-4">
                Choose Your Path
              </h2>
              <p className="text-white/50 text-lg max-w-xl mx-auto">
                Both roles are completely free to join. Just a small allocation fee when you get assigned a job.
              </p>
            </motion.div>

            <div className="grid md:grid-cols-2 gap-6 max-w-3xl mx-auto">
              {plans.map((plan, i) => (
                <motion.div
                  key={plan.name}
                  custom={i}
                  initial="hidden"
                  whileInView="visible"
                  viewport={{ once: true, margin: "-50px" }}
                  variants={fadeUp}
                  className={`relative p-8 rounded-2xl border transition-all duration-300 ${
                    plan.popular
                      ? "bg-white/[0.06] border-primary/30 shadow-xl " + plan.shadow
                      : "bg-white/[0.03] border-white/10 hover:border-white/20"
                  }`}
                  data-testid={`plan-${plan.role}`}
                >
                  {plan.popular && (
                    <div className="absolute -top-3 left-1/2 -translate-x-1/2">
                      <span className="px-4 py-1 rounded-full text-xs font-semibold bg-gradient-to-r from-primary to-purple-500 text-white shadow-lg" data-testid="badge-popular">
                        Most Popular
                      </span>
                    </div>
                  )}

                  <h3 className="text-xl font-display font-bold text-white mb-1">{plan.name}</h3>
                  <p className="text-white/50 text-sm mb-4">{plan.subtitle}</p>

                  <div className="flex items-baseline gap-1 mb-6">
                    <span className={`text-4xl font-bold bg-clip-text text-transparent bg-gradient-to-r ${plan.accent}`}>{plan.price}</span>
                    <span className="text-white/40 text-sm">forever</span>
                  </div>

                  <ul className="space-y-3 mb-8">
                    {plan.features.map((feature) => (
                      <li key={feature} className="flex items-start gap-3 text-sm">
                        <CheckCircle className="w-4 h-4 text-teal-400 mt-0.5 flex-shrink-0" />
                        <span className="text-white/70">{feature}</span>
                      </li>
                    ))}
                  </ul>

                  <Button
                    className={`w-full rounded-xl py-5 font-semibold ${
                      plan.popular
                        ? "glass-button"
                        : "bg-white/10 text-white border border-white/10 hover:bg-white/20"
                    }`}
                    onClick={() => setLocation(user ? "/dashboard" : "/auth")}
                    data-testid={`button-join-${plan.role}`}
                  >
                    Join as {plan.name}
                    <ArrowRight className="w-4 h-4 ml-2" />
                  </Button>
                </motion.div>
              ))}
            </div>
          </div>
        </section>

        <section className="py-16 sm:py-24 relative" data-testid="section-testimonials">
          <div className="absolute inset-0 bg-gradient-to-b from-transparent via-secondary/5 to-transparent" />
          <div className="relative max-w-5xl mx-auto px-4 sm:px-6">
            <motion.div
              initial="hidden"
              whileInView="visible"
              viewport={{ once: true, margin: "-50px" }}
              variants={fadeUp}
              custom={0}
              className="text-center mb-16"
            >
              <h2 className="text-3xl sm:text-4xl font-display font-bold text-white mb-4">
                Loved by Kenyans
              </h2>
              <p className="text-white/50 text-lg max-w-xl mx-auto">
                Hear from people who are already building their careers with WorkInvest.
              </p>
            </motion.div>

            <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-6">
              {testimonials.map((t, i) => (
                <motion.div
                  key={t.name}
                  custom={i}
                  initial="hidden"
                  whileInView="visible"
                  viewport={{ once: true, margin: "-50px" }}
                  variants={fadeUp}
                  className="p-6 rounded-2xl bg-white/[0.03] backdrop-blur-sm border border-white/10"
                  data-testid={`testimonial-${i}`}
                >
                  <div className="flex gap-1 mb-4">
                    {Array.from({ length: t.rating }).map((_, j) => (
                      <Star key={j} className="w-4 h-4 fill-yellow-400 text-yellow-400" />
                    ))}
                  </div>
                  <p className="text-white/70 text-sm leading-relaxed mb-5 italic">"{t.text}"</p>
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-full bg-gradient-to-br from-primary/40 to-secondary/40 flex items-center justify-center">
                      <span className="text-white font-semibold text-sm">{t.name.charAt(0)}</span>
                    </div>
                    <div>
                      <p className="text-white font-medium text-sm">{t.name}</p>
                      <div className="flex items-center gap-1 text-white/40 text-xs">
                        <MapPin className="w-3 h-3" />
                        {t.location} · {t.role}
                      </div>
                    </div>
                  </div>
                </motion.div>
              ))}
            </div>
          </div>
        </section>

        <section className="py-16 sm:py-24" data-testid="section-cta">
          <div className="max-w-3xl mx-auto px-4 sm:px-6">
            <motion.div
              initial="hidden"
              whileInView="visible"
              viewport={{ once: true, margin: "-50px" }}
              variants={fadeUp}
              custom={0}
              className="relative p-10 sm:p-14 rounded-3xl bg-gradient-to-br from-primary/20 via-secondary/10 to-accent/10 border border-white/10 text-center overflow-hidden"
            >
              <div className="absolute top-0 right-0 w-64 h-64 bg-primary/10 rounded-full blur-3xl" />
              <div className="absolute bottom-0 left-0 w-48 h-48 bg-secondary/10 rounded-full blur-3xl" />
              <div className="relative z-10">
                <h2 className="text-3xl sm:text-4xl font-display font-bold text-white mb-4">
                  Ready to Start?
                </h2>
                <p className="text-white/60 text-lg mb-8 max-w-md mx-auto">
                  Join thousands of Kenyans already earning and hiring on WorkInvest. It's free to get started.
                </p>
                <Button
                  size="lg"
                  className="glass-button text-base px-10 py-6 rounded-xl"
                  onClick={() => setLocation(user ? "/dashboard" : "/auth")}
                  data-testid="button-cta-join"
                >
                  Create Free Account
                  <ArrowRight className="w-5 h-5 ml-2" />
                </Button>
              </div>
            </motion.div>
          </div>
        </section>

        <footer className="py-8 border-t border-white/5" data-testid="footer">
          <div className="max-w-5xl mx-auto px-4 sm:px-6 flex flex-col sm:flex-row items-center justify-between gap-4">
            <div className="flex items-center gap-2">
              <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-primary to-secondary flex items-center justify-center">
                <Briefcase className="w-4 h-4 text-white" />
              </div>
              <span className="font-display font-bold text-white text-sm">WorkInvest</span>
            </div>
            <p className="text-white/30 text-xs">
              &copy; {new Date().getFullYear()} WorkInvest. All rights reserved.
            </p>
            <div className="flex gap-6">
              <Link href="/auth" className="text-white/40 hover:text-white/70 text-sm transition-colors" data-testid="link-login">Sign In</Link>
              <Link href="/auth" className="text-white/40 hover:text-white/70 text-sm transition-colors" data-testid="link-register">Register</Link>
            </div>
          </div>
        </footer>
      </div>
    </>
  );
}
