import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

interface PriceAlert {
  id: string;
  flightId: string;
  targetPrice: number;
  currentPrice: number;
  userId: string;
  email: string;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

interface CreatePriceAlertParams {
  flightId: string;
  targetPrice: number;
  email?: string;
}

// Mock API functions (replace with actual API calls)
const createPriceAlert = async (params: CreatePriceAlertParams): Promise<PriceAlert> => {
  // Simulate API call
  return new Promise((resolve) => {
    setTimeout(() => {
      resolve({
        id: `alert-${Date.now()}`,
        flightId: params.flightId,
        targetPrice: params.targetPrice,
        currentPrice: params.targetPrice + 50, // Mock current price
        userId: 'current-user',
        email: params.email || 'user@example.com',
        isActive: true,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      });
    }, 1000);
  });
};

const getPriceAlerts = async (): Promise<PriceAlert[]> => {
  // Simulate API call
  return new Promise((resolve) => {
    setTimeout(() => {
      resolve([]);
    }, 500);
  });
};

const deletePriceAlert = async (alertId: string): Promise<void> => {
  // Simulate API call
  return new Promise((resolve) => {
    setTimeout(() => {
      resolve();
    }, 500);
  });
};

export const usePriceAlerts = () => {
  const queryClient = useQueryClient();
  const [loading, setLoading] = useState(false);

  // Get all price alerts for the current user
  const {
    data: alerts = [],
    isLoading: isLoadingAlerts,
    error: alertsError,
  } = useQuery({
    queryKey: ['priceAlerts'],
    queryFn: getPriceAlerts,
  });

  // Create price alert mutation
  const createAlertMutation = useMutation({
    mutationFn: createPriceAlert,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['priceAlerts'] });
    },
  });

  // Delete price alert mutation
  const deleteAlertMutation = useMutation({
    mutationFn: deletePriceAlert,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['priceAlerts'] });
    },
  });

  const createAlert = async (params: CreatePriceAlertParams) => {
    setLoading(true);
    try {
      const result = await createAlertMutation.mutateAsync(params);
      return { success: true, data: result };
    } catch (error) {
      return { success: false, error };
    } finally {
      setLoading(false);
    }
  };

  const deleteAlert = async (alertId: string) => {
    try {
      await deleteAlertMutation.mutateAsync(alertId);
      return { success: true };
    } catch (error) {
      return { success: false, error };
    }
  };

  return {
    alerts,
    isLoadingAlerts,
    alertsError,
    createAlert,
    deleteAlert,
    loading: loading || createAlertMutation.isPending || deleteAlertMutation.isPending,
    isCreating: createAlertMutation.isPending,
    isDeleting: deleteAlertMutation.isPending,
  };
};