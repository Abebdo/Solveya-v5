from playwright.sync_api import Page, expect, sync_playwright

def verify_solveya(page: Page):
    # 1. Arrange: Go to the app
    page.goto("http://localhost:3000")

    # Wait for the app to load (look for the logo or main text)
    expect(page.get_by_text("Secure the Signal.")).to_be_visible()

    # 2. Act: Type a URL to test auto-detection
    # Find the textarea by placeholder or role
    textarea = page.locator("textarea")
    textarea.fill("https://example.com/suspicious")

    # 3. Assert: Check if the mode switched to URL Scanner
    # The badge text changes to "URL Scanner"
    expect(page.get_by_text("URL Scanner")).to_be_visible()

    # 4. Screenshot
    page.screenshot(path="verification/solveya_home.png")

if __name__ == "__main__":
    with sync_playwright() as p:
        browser = p.chromium.launch(headless=True)
        page = browser.new_page()
        try:
            verify_solveya(page)
            print("Verification successful!")
        except Exception as e:
            print(f"Verification failed: {e}")
            page.screenshot(path="verification/error.png")
        finally:
            browser.close()
