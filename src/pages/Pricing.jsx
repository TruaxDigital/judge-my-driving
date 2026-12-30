import React, { useState, useEffect } from 'react';
import useSEO from '@/hooks/useSEO';
import { base44 } from '@/api/base44Client';
import { useQuery } from '@tanstack/react-query';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { CheckCircle, Loader2, Truck, User, Users, Mail } from 'lucide-react';
import { cn } from '@/lib/utils';
import { captureAttribution } from '@/lib/attribution';
import { startCheckout } from '@/lib/checkout';
import { PLANS } from '@/lib/plans';
import EnterpriseContactForm from '@/components/pricing/EnterpriseContactForm';

const PLAN_ICONS = { individual: User, family: Users, starter_fleet: Truck, professional_fleet: Truck };

export default function Pricing() {
  useSEO({
    title: 'Pricing | Judge My Driving Stickers',
    description: 'Individual plans start at $49/year. Fleet plans from $999/year. See what\'s included in each Judge My Driving plan and choose the right fit for your needs.',
    canonical: 'https://app.judgemydriving.com/Pricing',
  });

  const [loading, setLoading] = useState(null);
  const [checkoutError, setCheckoutError] = useState(null);
  const [enterpriseFormOpen, setEnterpriseFormOpen] = useState(false);
  const [enterprisePlanName, setEnterprisePlanName] = useState('');
  const [isAuthed, setIsAuthed] = useState(false);

  const { data: user } = useQuery({
    queryKey: ['me'],
    queryFn: () => base44.auth.me(),
    enabled: isAuthed,
  });

  useEffect(() => {
    captureAttribution();
    base44.auth.isAuthenticated().then(setIsAuthed);
  }, []);

  const handleSubscribe = async (planId) => {
    setCheckoutError(null);
    setLoading(planId);
    setCheckoutError(await startCheckout(planId));
    setLoading(null);
  };

  const handleEnterprise = (planName = '') => {
    setEnterprisePlanName(planName);
    setEnterpriseFormOpen(true);
  };

  return (
    <div className="space-y-10 max-w-5xl mx-auto px-6 py-8">
      {!isAuthed && (
        <div className="flex items-center justify-between">
          <a href="/get-started" className="text-sm text-muted-foreground hover:text-foreground flex items-center gap-1">
            Back
          </a>
          <button
            className="text-sm text-foreground underline"
            onClick={() => base44.auth.redirectToLogin('/Pricing')}
          >
            Sign in
          </button>
        </div>
      )}
      <div className="text-center space-y-3">
        <div className="flex justify-center mb-4">
          <img src="https://cdn.jsdelivr.net/gh/TruaxDigital/judge-my-driving@main/judge-my-driving-horizontal-logo-white.svg" alt="Judge My Driving" className="h-28 w-auto" />
        </div>
        <h1 className="text-4xl font-extrabold text-foreground tracking-tight">Pick a plan</h1>
        <p className="text-muted-foreground text-lg">Billed yearly. Shipping included. Full refund within 30 days.</p>
        {checkoutError && <p role="alert" className="text-destructive font-medium">{checkoutError}</p>}
        {isAuthed && user?.subscription_status === 'active' && (
          <Badge className="bg-green-500/10 text-green-600 border-green-500/20 border">
            You have an active subscription
          </Badge>
        )}
        {isAuthed && user?.subscription_status === 'past_due' && (
          <div className="bg-red-500/10 border border-red-500/20 rounded-xl px-4 py-3 text-sm text-red-600 max-w-md mx-auto">
            Your subscription payment failed. Please update your payment method.
          </div>
        )}
      </div>

      {/* B2C */}
      <div>
        <h2 className="text-xl font-bold mb-4 text-center">Personal plans</h2>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 items-stretch">
          {PLANS.filter(p => !p.fleet).map(plan => (
            <PlanCard
              key={plan.id}
              plan={plan}
              loading={loading === plan.id}
              current={isAuthed && user?.plan_tier === plan.id}
              onSubscribe={handleSubscribe}
            />
          ))}
        </div>
      </div>

      {/* Fleet */}
      <div>
        <h2 className="text-xl font-bold mb-4 text-center">Fleet plans</h2>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 items-stretch">
          {PLANS.filter(p => p.fleet).map(plan => (
            <PlanCard
              key={plan.id}
              plan={plan}
              loading={loading === plan.id}
              current={isAuthed && user?.plan_tier === plan.id}
              onSubscribe={handleSubscribe}
              onContactSales={handleEnterprise}
            />
          ))}
        </div>

        {/* Enterprise */}
        <div className="mt-6 bg-card border border-border rounded-2xl p-6 md:p-8 flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
          <div className="space-y-2">
            <div className="flex items-center gap-2">
              <Truck className="w-5 h-5 text-primary" />
              <h3 className="text-xl font-bold">Enterprise Fleet</h3>
              <Badge variant="outline">50+ vehicles</Badge>
            </div>
            <p className="text-muted-foreground">Starting at $3,499/year. Custom pricing, custom branding, and phone support.</p>
          </div>
          <div className="shrink-0">
            <Button onClick={() => handleEnterprise('Enterprise Fleet')} variant="outline" className="rounded-xl h-11 px-6">
              <Mail className="w-4 h-4 mr-2" /> Contact Sales
            </Button>
          </div>
        </div>
      </div>

      <EnterpriseContactForm open={enterpriseFormOpen} onClose={() => setEnterpriseFormOpen(false)} planName={enterprisePlanName} />


    </div>
  );
}

function PlanCard({ plan, loading, current, onSubscribe, onContactSales }) {
  const Icon = PLAN_ICONS[plan.id];
  const popular = plan.id === 'family';
  return (
    <div className={cn(
      'bg-card border-2 rounded-2xl p-6 flex flex-col gap-5 relative',
      popular ? 'border-primary shadow-lg' : 'border-border'
    )}>
      <div className="flex items-start justify-between">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <Icon className="w-5 h-5 text-primary" />
            <h3 className="text-lg font-bold text-foreground">{plan.name}</h3>
          </div>
          <p className="text-sm text-muted-foreground">{plan.summary}</p>
        </div>
        <div className="text-right">
          <span className="text-3xl font-extrabold text-foreground">${plan.price.toLocaleString()}</span>
          <span className="text-muted-foreground text-sm">/yr</span>
        </div>
      </div>

      <ul className="space-y-2 flex-1">
        {plan.features.map(f => (
          <li key={f} className="flex items-center gap-2 text-sm text-foreground">
            <CheckCircle className="w-4 h-4 text-primary shrink-0" />
            {f}
          </li>
        ))}
      </ul>

      {plan.addonPrice && <p className="text-xs text-muted-foreground">Add a vehicle: ${plan.addonPrice}/yr each</p>}

      <Button
        className={cn('w-full h-11 rounded-xl font-semibold', popular && 'bg-primary hover:bg-primary/90')}
        variant={popular ? 'default' : 'outline'}
        disabled={loading || current}
        onClick={() => onSubscribe(plan.id)}
      >
        {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : current ? 'Current Plan' : `Order ${plan.name}`}
      </Button>

      {plan.fleet && onContactSales && (
        <Button
          variant="ghost"
          className="w-full h-9 rounded-xl text-sm text-muted-foreground hover:text-foreground"
          onClick={() => onContactSales(plan.name)}
        >
          <Mail className="w-3.5 h-3.5 mr-1.5" /> Request a walkthrough
        </Button>
      )}
    </div>
  );
}