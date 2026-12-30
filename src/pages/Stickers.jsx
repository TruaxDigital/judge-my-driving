import React, { useState, useEffect } from 'react';
import { base44 } from '@/api/base44Client';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import usePullToRefresh from '@/hooks/usePullToRefresh';
import PullToRefreshIndicator from '../components/dashboard/PullToRefreshIndicator';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogDescription } from '@/components/ui/dialog';
import { Label } from '@/components/ui/label';
import { Loader2, Pencil, QrCode, Star, MessageSquare, Globe, ExternalLink, PackageCheck, Palette, RefreshCw, PlusCircle, MoreHorizontal, Power, Eye, EyeOff, Search, X } from 'lucide-react';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger, DropdownMenuSeparator } from '@/components/ui/dropdown-menu';
import moment from 'moment';
import QRCodeModal from '../components/stickers/QRCodeModal';
import StickerDesignPicker from '../components/stickers/StickerDesignPicker';
import ReplacementStickerDialog from '../components/stickers/ReplacementStickerDialog';
import StickerSetupDialog from '../components/stickers/StickerSetupDialog';
import { getDesign } from '@/lib/designs';
import { toast } from '@/components/ui/use-toast';
import { cn, isInIframe } from '@/lib/utils';

export default function Stickers() {
  const queryClient = useQueryClient();

  const handleRefresh = async () => {
    await queryClient.invalidateQueries({ queryKey: ['my-stickers'] });
  };
  const { containerRef, pullDistance, refreshing } = usePullToRefresh(handleRefresh);
  const [editDialog, setEditDialog] = useState(null);
  const [editLabel, setEditLabel] = useState('');
  const [qrSticker, setQrSticker] = useState(null);
  const [designDialog, setDesignDialog] = useState(null);
  const [selectedDesign, setSelectedDesign] = useState(null);
  const [replacementSticker, setReplacementSticker] = useState(null);
  const [addonLoading, setAddonLoading] = useState(false);
  const [claimLoading, setClaimLoading] = useState(false);
  const [setupStickers, setSetupStickers] = useState([]);
  const [showHidden, setShowHidden] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');

  const { data: user } = useQuery({
    queryKey: ['me'],
    queryFn: () => base44.auth.me(),
  });

  const { data: stickers = [], isLoading } = useQuery({
    queryKey: ['my-stickers'],
    queryFn: async () => {
      const u = await base44.auth.me();
      return base44.entities.Sticker.filter({ owner_id: u.id }, '-created_date');
    },
  });

  const openCheckout = async (mode) => {
    if (isInIframe()) {
      toast({ title: 'Open the app in its own tab to check out.' });
      return;
    }
    setAddonLoading(true);
    try {
      const { data } = await base44.functions.invoke('createCheckoutSession', { mode });
      if (!data?.url) throw new Error(data?.error);
      window.location.href = data.url;
    } catch (err) {
      setAddonLoading(false);
      toast({
        variant: 'destructive',
        title: 'Checkout did not open',
        description: err?.response?.data?.error || 'Try again in a moment.',
      });
    }
  };
  const handleOrderMore = () => openCheckout('addon');
  const handleUpgrade = () => openCheckout('upgrade');

  const handleClaimSticker = async () => {
    setClaimLoading(true);
    try {
      await base44.functions.invoke('provisionMyStickers', {});
      // Optimistically decrement the credit count in the cache immediately
      queryClient.setQueryData(['me'], (old) => old ? { ...old, sticker_credits: Math.max(0, (old.sticker_credits || 0) - 1) } : old);
      // Refetch both to get accurate server state
      await Promise.all([
        queryClient.refetchQueries({ queryKey: ['my-stickers'] }),
        queryClient.refetchQueries({ queryKey: ['me'] }),
      ]);
      // Find the newly created unclaimed sticker to open the wizard
      const u = await base44.auth.me();
      const allStickers = await base44.entities.Sticker.filter({ owner_id: u.id }, '-created_date');
      const unclaimedNew = allStickers.filter(s => !s.printful_order_id);
      if (unclaimedNew.length > 0) {
        setSetupStickers([unclaimedNew[0]]);
      }
    } catch (err) {
      toast({ variant: 'destructive', title: 'That did not work', description: err?.response?.data?.error || 'Try again in a moment.' });
    }
    setClaimLoading(false);
  };

  // Stickers that haven't been sent to Printful yet (no printful_order_id)
  const unclaimedStickers = stickers.filter(s => !s.printful_order_id);

  // Arriving from checkout: go straight to setup, or confirm what was bought.
  useEffect(() => {
    if (isLoading || !user) return;
    const params = new URLSearchParams(window.location.search);
    const setup = params.has('setup') || params.has('addon_success');
    const replaced = params.has('replacement_success');
    if (!setup && !replaced) return;
    window.history.replaceState({}, '', window.location.pathname);
    if (replaced) {
      toast({ title: 'Replacement ordered', description: 'Same QR code, so your ratings carry over.' });
    } else if (unclaimedStickers.length > 0) {
      setSetupStickers(unclaimedStickers);
    } else if (params.has('addon_success')) {
      toast({ title: 'Payment received', description: 'Your new sticker shows up here in a minute. Pull down or refresh to see it.' });
    }
  }, [isLoading, user, stickers]);

  // Filter stickers based on visibility and user role (fleet users can hide/show)
  const isFleetUser = ['fleet_admin', 'starter_fleet', 'professional_fleet'].includes(user?.role) || user?.plan === 'fleet';
  const baseVisible = isFleetUser && !showHidden ? stickers.filter(s => !s.is_hidden) : stickers;
  const visibleStickers = isFleetUser && searchQuery.trim()
    ? baseVisible.filter(s => {
        const q = searchQuery.toLowerCase();
        return (
          (s.driver_label || '').toLowerCase().includes(q) ||
          (s.driver_name || '').toLowerCase().includes(q) ||
          (s.vehicle_id || '').toLowerCase().includes(q) ||
          (s.unique_code || '').toLowerCase().includes(q) ||
          (s.fleet_group || '').toLowerCase().includes(q)
        );
      })
    : baseVisible;

  const updateMutation = useMutation({
    mutationFn: ({ id, data }) => base44.entities.Sticker.update(id, data),
    onMutate: async ({ id, data }) => {
      // Optimistic update for all toggle fields + rename
      await queryClient.cancelQueries({ queryKey: ['my-stickers'] });
      const previous = queryClient.getQueryData(['my-stickers']);
      queryClient.setQueryData(['my-stickers'], (old = []) =>
        old.map(s => s.id === id ? { ...s, ...data } : s)
      );
      return { previous };
    },
    onError: (_err, _vars, context) => {
      if (context?.previous) queryClient.setQueryData(['my-stickers'], context.previous);
    },
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: ['my-stickers'] });
      setEditDialog(null);
      setDesignDialog(null);
    },
  });

  const statusColors = {
    active: 'bg-green-500/10 text-green-600 border-green-500/20',
    pending: 'bg-yellow-500/10 text-yellow-600 border-yellow-500/20',
    registered: 'bg-blue-500/10 text-blue-600 border-blue-500/20',
    deactivated: 'bg-zinc-500/10 text-zinc-500 border-zinc-500/20',
  };

  if (isLoading) {
    return (
      <div className="flex justify-center py-20">
        <Loader2 className="w-8 h-8 text-primary animate-spin" />
      </div>
    );
  }

  return (
    <div className="space-y-6" ref={containerRef}>
      <PullToRefreshIndicator pullDistance={pullDistance} refreshing={refreshing} />
      <div className="flex flex-col gap-3">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-3xl font-bold text-foreground tracking-tight">My Stickers</h1>
            <p className="text-muted-foreground mt-1">Stickers linked to your account.</p>
          </div>
          <div className="hidden sm:flex items-center gap-2">
            {isFleetUser && (
              <div className="relative">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground pointer-events-none" />
                <Input
                  placeholder="Filter by name, plate, driver…"
                  value={searchQuery}
                  onChange={e => setSearchQuery(e.target.value)}
                  className="pl-9 pr-8 w-56 rounded-xl h-9"
                />
                {searchQuery && (
                  <button onClick={() => setSearchQuery('')} className="absolute right-2.5 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground">
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            )}
            {user?.plan_tier === 'individual' && (
              <Button variant="outline" onClick={handleUpgrade} disabled={addonLoading} className="rounded-xl">
                {addonLoading ? <Loader2 className="w-4 h-4 animate-spin mr-2" /> : <PlusCircle className="w-4 h-4 mr-2" />}
                Upgrade to Add Vehicles
              </Button>
            )}
            {(['family', 'starter_fleet', 'professional_fleet'].includes(user?.plan_tier) || user?.plan === 'fleet') && (
              <Button variant="outline" onClick={handleOrderMore} disabled={addonLoading} className="rounded-xl">
                {addonLoading ? <Loader2 className="w-4 h-4 animate-spin mr-2" /> : <PlusCircle className="w-4 h-4 mr-2" />}
                Order More Stickers
              </Button>
            )}
          </div>
        </div>
        {/* Mobile: action buttons only (filter appears below banners) */}
        <div className="flex sm:hidden flex-col gap-2">
          {user?.plan_tier === 'individual' && (
            <Button variant="outline" onClick={handleUpgrade} disabled={addonLoading} className="rounded-xl w-full">
              {addonLoading ? <Loader2 className="w-4 h-4 animate-spin mr-2" /> : <PlusCircle className="w-4 h-4 mr-2" />}
              Upgrade to Add Vehicles
            </Button>
          )}
          {(['family', 'starter_fleet', 'professional_fleet'].includes(user?.plan_tier) || user?.plan === 'fleet') && (
            <Button variant="outline" onClick={handleOrderMore} disabled={addonLoading} className="rounded-xl w-full">
              {addonLoading ? <Loader2 className="w-4 h-4 animate-spin mr-2" /> : <PlusCircle className="w-4 h-4 mr-2" />}
              Order More Stickers
            </Button>
          )}
        </div>
      </div>

      {/* Banner for claiming stickers with available credits — only show if no stickers provisioned yet */}
      {(user?.sticker_credits || 0) > 0 && (
        <div className="bg-yellow-500/10 border border-yellow-500/30 rounded-2xl p-4 flex items-center justify-between gap-4">
          <div>
            <p className="font-semibold text-foreground text-sm">
              You have {user.sticker_credits} free sticker{user.sticker_credits > 1 ? 's' : ''} to use
            </p>
            <p className="text-xs text-muted-foreground mt-0.5">
              It comes with its own QR code. Shipping is included.
            </p>
          </div>
          <Button 
            onClick={handleClaimSticker} 
            disabled={claimLoading} 
            className="rounded-xl bg-yellow-400 hover:bg-yellow-500 text-yellow-950 font-semibold whitespace-nowrap shrink-0"
          >
            {claimLoading ? <Loader2 className="w-4 h-4 animate-spin mr-2" /> : <PlusCircle className="w-4 h-4 mr-2" />}
            Use one now
          </Button>
        </div>
      )}

      {/* Paid for, not printed yet */}
      {unclaimedStickers.length > 0 && (
        <div className="bg-primary text-primary-foreground rounded-2xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <p className="font-semibold">
              {unclaimedStickers.length === 1 ? 'Your sticker is ready to print' : `${unclaimedStickers.length} stickers are ready to print`}
            </p>
            <p className="text-sm mt-0.5">Confirm the design and address, and we ship. Nothing more to pay.</p>
          </div>
          <Button
            onClick={() => setSetupStickers(unclaimedStickers)}
            className="rounded-xl bg-foreground text-background hover:bg-foreground/90 shrink-0 dark:bg-background dark:text-foreground"
          >
            Set up and ship
          </Button>
        </div>
      )}

      {/* Mobile-only fleet filter — below banners, above sticker list */}
      {isFleetUser && stickers.length > 0 && (
        <div className="sm:hidden relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground pointer-events-none" />
          <Input
            placeholder="Filter by name, plate, driver…"
            value={searchQuery}
            onChange={e => setSearchQuery(e.target.value)}
            className="pl-9 pr-8 rounded-xl w-full"
          />
          {searchQuery && (
            <button onClick={() => setSearchQuery('')} className="absolute right-2.5 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground">
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      )}

      {stickers.length === 0 ? (
        <div className="bg-card border border-border rounded-2xl p-12 text-center space-y-4">
          <div className="w-16 h-16 bg-primary/10 rounded-2xl flex items-center justify-center mx-auto">
            <PackageCheck className="w-8 h-8 text-primary" />
          </div>
          <div>
            <p className="font-semibold text-foreground">No stickers yet</p>
            <p className="text-muted-foreground text-sm mt-1">
              Pick a plan and your stickers show up here, ready to set up.
            </p>
            <Button asChild className="mt-4 rounded-xl"><a href="/Pricing">See plans</a></Button>
          </div>
        </div>
      ) : (
        <div className="space-y-4">
          {isFleetUser && stickers.some(s => s.is_hidden) && (
            <div className="flex items-center gap-2">
              <Button
                variant={showHidden ? "default" : "outline"}
                size="sm"
                className="rounded-lg"
                onClick={() => setShowHidden(!showHidden)}
              >
                {showHidden ? 'Hide' : 'Show'} Hidden ({stickers.filter(s => s.is_hidden).length})
              </Button>
            </div>
          )}
          <div className="grid gap-4">
            {visibleStickers.map(sticker => (
              <div key={sticker.id} className="bg-card border border-border rounded-2xl p-6 flex flex-col gap-4">
              <div className="flex flex-col sm:flex-row sm:items-center gap-4">
                <div className="flex-1 min-w-0 space-y-2">
                  <div className="flex items-center gap-3 flex-wrap">
                    <h3 className="font-semibold text-foreground text-lg">
                      {sticker.driver_label || 'Unnamed Vehicle'}
                    </h3>
                    <Badge variant="outline" className={cn("border text-xs", statusColors[sticker.status])}>
                      {!sticker.printful_order_id && sticker.status === 'pending' ? 'not shipped' : sticker.status}
                    </Badge>
                    {sticker.start_date && (() => { const days = moment().diff(moment(sticker.start_date), 'days'); return days >= 0 && days <= 90; })() && (
                      <Badge variant="outline" className="text-xs border-yellow-500/30 text-yellow-600 bg-yellow-500/5">🆕 90 Days</Badge>
                    )}
                    {sticker.fleet_group && (
                      <Badge variant="outline" className="text-xs border-blue-500/30 text-blue-600 bg-blue-500/5">
                        {sticker.fleet_group}
                      </Badge>
                    )}
                    {getDesign(sticker.design_id) && (
                      <Badge variant="outline" className="text-xs border-primary/30 text-primary/80">
                        <Palette className="w-3 h-3 mr-1" />
                        {getDesign(sticker.design_id).label}
                      </Badge>
                    )}
                  </div>
                  <div className="flex items-center gap-4 text-sm text-muted-foreground">
                    <span className="flex items-center gap-1.5 font-mono">
                      <QrCode className="w-4 h-4" />
                      {sticker.unique_code}
                    </span>
                    <span className="flex items-center gap-1.5">
                      <MessageSquare className="w-4 h-4" />
                      {sticker.feedback_count || 0} reviews
                    </span>
                    <span className="flex items-center gap-1.5">
                      <Star className="w-4 h-4" />
                      {sticker.average_rating || 'No ratings'}
                    </span>
                  </div>
                </div>
                <div className="flex items-center gap-2 shrink-0 flex-wrap">
                  <Button variant="outline" size="sm" className="rounded-lg" onClick={() => setQrSticker(sticker)}>
                    <QrCode className="w-4 h-4 mr-1" /> QR Code
                  </Button>
                  <Button
                    variant={sticker.printful_order_id ? 'outline' : 'default'}
                    size="sm"
                    className={`rounded-lg ${!sticker.printful_order_id ? 'bg-yellow-400 hover:bg-yellow-500 text-yellow-950 border-yellow-400' : ''}`}
                    onClick={() => {
                      if (sticker.printful_order_id) {
                        setSelectedDesign(sticker.design_id || null);
                        setDesignDialog(sticker);
                      } else {
                        setSetupStickers([sticker]);
                      }
                    }}
                  >
                    <Palette className="w-4 h-4 mr-1" /> {sticker.printful_order_id ? 'Design' : 'Set up and ship'}
                  </Button>
                  {/* Public Leaderboard Toggle */}
                  <Button
                    variant="outline"
                    size="sm"
                    className={cn('rounded-lg', sticker.public_scorecard ? 'border-green-500/40 text-green-600 bg-green-500/5 hover:bg-green-500/10' : 'text-muted-foreground')}
                    onClick={() => updateMutation.mutate({ id: sticker.id, data: { public_scorecard: !sticker.public_scorecard } })}
                  >
                    {sticker.public_scorecard ? <Eye className="w-4 h-4 mr-1" /> : <EyeOff className="w-4 h-4 mr-1" />}
                    {sticker.public_scorecard ? 'Public' : 'Private'}
                  </Button>
                  {/* View Public Profile */}
                  {sticker.public_scorecard && (
                    <a href={`/driver-profile?code=${sticker.unique_code}`} target="_blank" rel="noopener noreferrer">
                      <Button variant="outline" size="sm" className="rounded-lg text-primary border-primary/30 hover:bg-primary/5">
                        <Globe className="w-4 h-4 mr-1" /> Profile
                      </Button>
                    </a>
                  )}
                  {/* More Actions Dropdown */}
                  <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                      <Button variant="outline" size="sm" className="rounded-lg px-2">
                        <MoreHorizontal className="w-4 h-4" />
                      </Button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="end">
                      <DropdownMenuItem onClick={() => { setEditLabel(sticker.driver_label || ''); setEditDialog(sticker); }}>
                        <Pencil className="w-4 h-4 mr-2" /> Rename
                      </DropdownMenuItem>
                      {sticker.printful_order_id && (
                        <DropdownMenuItem onClick={() => setReplacementSticker(sticker)}>
                          <RefreshCw className="w-4 h-4 mr-2" /> Order Replacement
                        </DropdownMenuItem>
                      )}
                      <a href={`/scan/${sticker.unique_code}`} target="_blank" rel="noopener noreferrer">
                        <DropdownMenuItem>
                          <ExternalLink className="w-4 h-4 mr-2" /> Preview Scan Page
                        </DropdownMenuItem>
                      </a>
                      <DropdownMenuSeparator />
                      <DropdownMenuItem
                        className={sticker.status === 'active' ? 'text-destructive focus:text-destructive' : ''}
                        onClick={() => updateMutation.mutate({ id: sticker.id, data: { status: sticker.status === 'active' ? 'deactivated' : 'active' } })}
                      >
                        <Power className="w-4 h-4 mr-2" />
                        {sticker.status === 'active' ? 'Deactivate' : 'Activate'}
                      </DropdownMenuItem>
                      {isFleetUser && (
                        <DropdownMenuItem
                          onClick={() => updateMutation.mutate({ id: sticker.id, data: { is_hidden: !sticker.is_hidden } })}
                        >
                          {sticker.is_hidden ? <Eye className="w-4 h-4 mr-2" /> : <EyeOff className="w-4 h-4 mr-2" />}
                          {sticker.is_hidden ? 'Unhide' : 'Hide'} from Dashboard
                        </DropdownMenuItem>
                      )}
                      </DropdownMenuContent>
                      </DropdownMenu>
                </div>
              </div>
            </div>
              ))}
          </div>
        </div>
      )}

      {/* QR Code Modal */}
      <QRCodeModal sticker={qrSticker} open={!!qrSticker} onClose={() => setQrSticker(null)} />

      {/* Rename Dialog */}
      <Dialog open={!!editDialog} onOpenChange={(open) => { if (!open) setEditDialog(null); }}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Rename Sticker</DialogTitle>
            <DialogDescription>Give this sticker a nickname so you can identify which vehicle it belongs to.</DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-2">
            <div className="space-y-2">
              <Label>Vehicle Nickname</Label>
              <Input
                placeholder="e.g. Mom's Car, Fleet Truck #5"
                value={editLabel}
                onChange={(e) => setEditLabel(e.target.value)}
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setEditDialog(null)}>Cancel</Button>
            <Button
              onClick={() => updateMutation.mutate({ id: editDialog.id, data: { driver_label: editLabel } })}
              disabled={updateMutation.isPending}
            >
              {updateMutation.isPending ? <Loader2 className="w-4 h-4 animate-spin" /> : 'Save'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Design Picker Dialog */}
      <Dialog open={!!designDialog} onOpenChange={(open) => { if (!open) setDesignDialog(null); }}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>Choose Sticker Design</DialogTitle>
            <DialogDescription>
              Select a design for <strong>{designDialog?.driver_label || designDialog?.unique_code}</strong>. Your current sticker keeps working. The new design prints on your next replacement.
            </DialogDescription>
          </DialogHeader>
          <div className="py-2 max-h-[60vh] overflow-y-auto pr-1">
            <StickerDesignPicker value={selectedDesign} onChange={setSelectedDesign} />
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDesignDialog(null)}>Cancel</Button>
            <Button
              onClick={() => updateMutation.mutate({ id: designDialog.id, data: { design_id: selectedDesign } })}
              disabled={updateMutation.isPending || !selectedDesign}
            >
              {updateMutation.isPending ? <Loader2 className="w-4 h-4 animate-spin" /> : 'Save Design'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Replacement Sticker Dialog */}
      <ReplacementStickerDialog
        sticker={replacementSticker}
        open={!!replacementSticker}
        onClose={() => setReplacementSticker(null)}
      />

      {setupStickers.length > 0 && (
        <StickerSetupDialog
          stickers={setupStickers}
          user={user}
          onClose={() => setSetupStickers([])}
          onOrdered={() => {
            queryClient.invalidateQueries({ queryKey: ['my-stickers'] });
            queryClient.invalidateQueries({ queryKey: ['me'] });
          }}
        />
      )}
    </div>
  );
}
