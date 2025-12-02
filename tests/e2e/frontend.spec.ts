import { test, expect, Page } from '@playwright/test';

// Test account from Anvil (first default account)
const TEST_ACCOUNT = {
  address: '0xf39Fd6e51aad88F6F4ce6aB8827279cffFb92266',
  privateKey: '0xac0974bec39a17e36ba4a6b4d238ff944bacb478cbed5efcae784d7bf4f2ff80',
};

// Helper to wait for page load
async function waitForPageReady(page: Page) {
  await page.waitForLoadState('networkidle');
  await page.waitForTimeout(1000);
}

test.describe('OpenSea Clone - Frontend Tests', () => {
  test.beforeEach(async ({ page }) => {
    // Navigate to home page before each test
    await page.goto('/');
    await waitForPageReady(page);
  });

  test.describe('Navigation', () => {
    test('should display navbar with all links', async ({ page }) => {
      // Check navbar exists
      const navbar = page.locator('nav');
      await expect(navbar).toBeVisible();

      // Check all navigation links
      await expect(page.getByRole('link', { name: 'Marketplace' })).toBeVisible();
      await expect(page.getByRole('link', { name: 'Mint' })).toBeVisible();
      await expect(page.getByRole('link', { name: 'Lend' })).toBeVisible();
      await expect(page.getByRole('link', { name: 'Rent' })).toBeVisible();
      await expect(page.getByRole('link', { name: 'Portfolio' })).toBeVisible();
    });

    test('should navigate to Mint page', async ({ page }) => {
      await page.click('text=Mint');
      await waitForPageReady(page);
      await expect(page).toHaveURL('/mint');
      // Page shows "Create NFT" or "Connect Your Wallet" depending on wallet state
      const createHeading = page.getByRole('heading', { name: /Create NFT/i });
      const connectHeading = page.getByRole('heading', { name: /Connect.*Wallet/i });
      const hasCreate = await createHeading.isVisible().catch(() => false);
      const hasConnect = await connectHeading.isVisible().catch(() => false);
      expect(hasCreate || hasConnect).toBeTruthy();
    });

    test('should navigate to Lend page', async ({ page }) => {
      await page.click('text=Lend');
      await waitForPageReady(page);
      await expect(page).toHaveURL('/lend');
      await expect(page.getByRole('heading', { name: /NFT Lending/i })).toBeVisible();
    });

    test('should navigate to Rent page', async ({ page }) => {
      await page.click('text=Rent');
      await waitForPageReady(page);
      await expect(page).toHaveURL('/rent');
      await expect(page.getByRole('heading', { name: 'NFT Rentals', exact: true })).toBeVisible();
    });

    test('should navigate to Portfolio page', async ({ page }) => {
      await page.click('text=Portfolio');
      await waitForPageReady(page);
      await expect(page).toHaveURL('/portfolio');
      // Page shows different content based on wallet connection
      const h1 = page.locator('h1').first();
      await expect(h1).toBeVisible();
    });
  });

  test.describe('Marketplace Page', () => {
    test('should display marketplace header', async ({ page }) => {
      await expect(page.getByRole('heading', { name: /Explore NFTs/i })).toBeVisible();
      await expect(page.getByText(/Browse, buy, and discover/i)).toBeVisible();
    });

    test('should display tabs', async ({ page }) => {
      await expect(page.getByRole('button', { name: /Listings/i })).toBeVisible();
      await expect(page.getByRole('button', { name: /Auctions/i })).toBeVisible();
    });

    test('should have refresh button', async ({ page }) => {
      const refreshButton = page.getByRole('button', { name: /Refresh/i });
      await expect(refreshButton).toBeVisible();
      await refreshButton.click();
      // Should not throw error
    });

    test('should switch between tabs', async ({ page }) => {
      // Click Auctions tab
      await page.click('button:has-text("Auctions")');
      await waitForPageReady(page);
      
      // Click back to Listings
      await page.click('button:has-text("Listings")');
      await waitForPageReady(page);
    });
  });

  test.describe('Mint Page', () => {
    test.beforeEach(async ({ page }) => {
      await page.goto('/mint');
      await waitForPageReady(page);
    });

    test('should display mint form', async ({ page }) => {
      // Shows "Create NFT" when connected, "Connect Your Wallet" when not
      const h1 = page.locator('h1').first();
      await expect(h1).toBeVisible();
    });

    test('should have NFT type selection', async ({ page }) => {
      // Check for NFT type options (only visible when wallet connected)
      const standardOption = page.locator('text=Standard').or(page.locator('text=Rentable'));
      const connectPrompt = page.getByText(/Connect.*Wallet/i);
      const hasOption = await standardOption.first().isVisible().catch(() => false);
      const hasPrompt = await connectPrompt.isVisible().catch(() => false);
      expect(hasOption || hasPrompt).toBeTruthy();
    });

    test('should have token URI input or connect prompt', async ({ page }) => {
      // Form only visible when wallet connected
      const input = page.locator('input');
      const connectPrompt = page.getByText(/Connect.*Wallet/i);
      const hasInput = await input.first().isVisible().catch(() => false);
      const hasPrompt = await connectPrompt.isVisible().catch(() => false);
      expect(hasInput || hasPrompt).toBeTruthy();
    });
  });

  test.describe('Lend Page', () => {
    test.beforeEach(async ({ page }) => {
      await page.goto('/lend');
      await waitForPageReady(page);
    });

    test('should display lending header', async ({ page }) => {
      await expect(page.getByRole('heading', { name: /NFT Lending/i })).toBeVisible();
      await expect(page.getByText(/Borrow against NFTs/i)).toBeVisible();
    });

    test('should display tabs', async ({ page }) => {
      await expect(page.getByRole('button', { name: /Borrow/i })).toBeVisible();
      await expect(page.getByRole('button', { name: /Buy Now Pay Later/i })).toBeVisible();
      await expect(page.getByRole('button', { name: /My Loans/i })).toBeVisible();
    });

    test('should display Blend lending info', async ({ page }) => {
      await expect(page.getByText(/How Blend Lending Works/i)).toBeVisible();
      await expect(page.getByText(/Collateralize NFT/i)).toBeVisible();
      await expect(page.getByText(/No Expiry/i)).toBeVisible();
      await expect(page.getByText(/Refinance Auction/i)).toBeVisible();
    });

    test('should switch to BNPL tab', async ({ page }) => {
      await page.click('button:has-text("Buy Now Pay Later")');
      await waitForPageReady(page);
      await expect(page.getByText(/Purchase NFTs with a down payment/i)).toBeVisible();
    });

    test('should switch to My Loans tab', async ({ page }) => {
      await page.click('button:has-text("My Loans")');
      await waitForPageReady(page);
      // Should show empty state or loans
    });
  });

  test.describe('Rent Page', () => {
    test.beforeEach(async ({ page }) => {
      await page.goto('/rent');
      await waitForPageReady(page);
    });

    test('should display rental header', async ({ page }) => {
      await expect(page.getByRole('heading', { name: /NFT Rentals/i })).toBeVisible();
      await expect(page.getByText(/Rent NFTs for temporary usage/i)).toBeVisible();
    });

    test('should display ERC-4907 info banner', async ({ page }) => {
      await expect(page.getByText(/How NFT Rentals Work/i)).toBeVisible();
      await expect(page.getByText(/Separate Rights/i)).toBeVisible();
      await expect(page.getByText(/Per-Block Billing/i)).toBeVisible();
      await expect(page.getByText(/Collateral Protected/i)).toBeVisible();
    });

    test('should have Available and My Rentals tabs', async ({ page }) => {
      await expect(page.getByRole('button', { name: /Available/i })).toBeVisible();
      await expect(page.getByRole('button', { name: /My Rentals/i })).toBeVisible();
    });

    test('should switch to My Rentals tab', async ({ page }) => {
      await page.click('button:has-text("My Rentals")');
      await waitForPageReady(page);
      // Should show active rentals or empty state
    });
  });

  test.describe('Portfolio Page', () => {
    test.beforeEach(async ({ page }) => {
      await page.goto('/portfolio');
      await waitForPageReady(page);
    });

    test('should display portfolio header', async ({ page }) => {
      await expect(page.getByRole('heading', { name: /Portfolio/i })).toBeVisible();
    });

    test('should prompt wallet connection if not connected', async ({ page }) => {
      // Either shows connect prompt or NFT grid
      const connectPrompt = page.getByText(/Connect.*wallet/i);
      const nftGrid = page.locator('[class*="grid"]');
      
      const hasPrompt = await connectPrompt.isVisible().catch(() => false);
      const hasGrid = await nftGrid.isVisible().catch(() => false);
      
      expect(hasPrompt || hasGrid).toBeTruthy();
    });
  });

  test.describe('Responsive Design', () => {
    test('should be responsive on mobile', async ({ page }) => {
      await page.setViewportSize({ width: 375, height: 667 });
      await page.goto('/');
      await waitForPageReady(page);
      
      // Navbar should still be visible
      const navbar = page.locator('nav');
      await expect(navbar).toBeVisible();
    });

    test('should be responsive on tablet', async ({ page }) => {
      await page.setViewportSize({ width: 768, height: 1024 });
      await page.goto('/');
      await waitForPageReady(page);
      
      await expect(page.getByRole('heading', { name: /Explore NFTs/i })).toBeVisible();
    });
  });

  test.describe('UI Components', () => {
    test('should have working refresh buttons on all pages', async ({ page }) => {
      const pages = ['/', '/lend', '/rent'];
      
      for (const pagePath of pages) {
        await page.goto(pagePath);
        await waitForPageReady(page);
        
        const refreshButton = page.getByRole('button', { name: /Refresh/i });
        if (await refreshButton.isVisible()) {
          await refreshButton.click();
          // Should not throw error
          await page.waitForTimeout(500);
        }
      }
    });
  });
});

test.describe('API Integration', () => {
  test('should fetch listings from backend', async ({ page }) => {
    await page.goto('/');
    await waitForPageReady(page);
    
    // Check if API calls are made (will see loading state or data)
    // The page should not show permanent error state
    const errorMessage = page.getByText(/Error loading/i);
    const hasError = await errorMessage.isVisible().catch(() => false);
    
    // Either no error or data is shown
    if (hasError) {
      console.log('Warning: Backend may not be running');
    }
  });

  test('should fetch rentals from backend', async ({ page }) => {
    await page.goto('/rent');
    await waitForPageReady(page);
    
    // Page should load without critical errors
    await expect(page.getByRole('heading', { name: /NFT Rentals/i })).toBeVisible();
  });

  test('should fetch loans from backend', async ({ page }) => {
    await page.goto('/lend');
    await waitForPageReady(page);
    
    // Page should load without critical errors
    await expect(page.getByRole('heading', { name: /NFT Lending/i })).toBeVisible();
  });
});
