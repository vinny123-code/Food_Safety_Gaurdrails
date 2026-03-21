# 🛡️ AI Safety Guard - Quick Start Guide

## Access the Feature
1. Go to: **http://localhost:5000/pages/safety-guard.html**
2. Or click **🛡️ Safety** in the navbar

## How It Works (3 Simple Steps)

### STEP 1: Upload Food Image
```
📸 Click or drag food images into the upload zone
- Supports JPG, PNG (max 5MB each)
- Can upload multiple images (better accuracy)
- Shows confirmation when ready
```

### STEP 2: Fill Inspection Details
```
👤 Inspector Name:          Your name
🏪 Donor Name:             Restaurant name  
🥘 Food Category:          Select from list (cooked, fresh, bakery, etc.)
🌡️ Storage Condition:       How it was stored (refrigerated, frozen, etc.)
📝 Additional Notes:        (Optional) Any extra observations
✓ Quality Checklist:        Verify 5 key safety criteria
```

### STEP 3: Get Certification
```
🔍 Click "Analyze Food Safety"
⏳ AI analyzes images (5-10 seconds)
🎯 See safety score (0-100)
📋 Review detailed findings
⬇️ Download official certificate
```

---

## Understanding Your Results

### Safety Score Meaning
```
🔴 0-30 Points:  UNSAFE ❌
                Don't use this food. Contact donor immediately.

🟡 31-70 Points: CAUTION ⚠️
                Additional inspection may be needed.
                Consult with NGO head before distribution.

🟢 71-100:       SAFE ✅
                Approved! Food cleared for distribution.
                Safe for all beneficiaries.
```

### Score Breakdown
- **Packaging Integrity** (25%): Is container sealed? Any damage?
- **Contamination Risk** (35%): Any visible mold, smell issues, spoilage?
- **Freshness Level** (25%): How recent/fresh does the food appear?
- **Temperature Compliance** (15%): Was it stored correctly for its type?

---

## Certificate Details

### What's Included
```
✓ Official Food Safety Certification
✓ Unique Certificate ID (trackable)
✓ Donor name & source verification
✓ Inspector name & credentials
✓ Exact date & time of inspection
✓ AI analysis findings
✓ Safety score (0-100)
✓ QR code for digital verification
```

### Digital Certificate
```
Download as: safety-cert-SG-XXXXXXXX.html
Send to: NGO admin, volunteer, donor (if requested)
Keep for: Legal records (liability protection)
```

---

## Real-World Examples

### Example 1: Restaurant Chicken Curry (HIGH SAFETY)
```
Inspector:      Priya Sharma
Donor:          Spice Garden Restaurant
Category:       Cooked Food (curry)
Storage:        Heated Box (50°C)
Images:         2 photos of packaging

Results:
  Overall Score:        94/100 ✓ SAFE
  Packaging:            96 (sealed, dated, labeled)
  Contamination Risk:   92 (no visible issues)
  Freshness:            96 (just packed)
  Temperature:          92 (properly heated)

Decision: ✅ APPROVED FOR DISTRIBUTION
```

### Example 2: Fresh Fruit Salad (NEEDS REVIEW)
```
Inspector:      Ravi Kumar
Donor:          Fresh & Clean Cafe
Category:       Fresh Produce
Storage:        Refrigerated (4°C)
Images:         3 photos showing contents

Results:
  Overall Score:        58/100 ⚠️ CAUTION
  Packaging:            72 (some condensation)
  Contamination Risk:   55 (minor browning detected)
  Freshness:            68 (appears 6+ hours old)
  Temperature:          60 (fridge temp unstable?)

Decision: ⚠️ NEEDS ADDITIONAL CHECK
Recommendation: Have NGO nutritionist do quick taste test
               before serving to vulnerable beneficiaries
```

### Example 3: Damaged Bread Loaves (UNSAFE)
```
Inspector:      Divya Reddy
Donor:          Golden Bakery
Category:       Bakery
Storage:        Ambient (room temp)
Images:         2 photos showing mold patches

Results:
  Overall Score:        18/100 ✗ UNSAFE
  Packaging:            25 (opened, exposed)
  Contamination Risk:   8 (visible mold detected!)
  Freshness:            35 (stale, odor concern)
  Temperature:          25 (not stored properly)

Decision: ❌ DO NOT USE
Action:   Contact bakery immediately.
          Storage/handling issue detected.
          Request repackaged donation.
```

---

## Pro Tips

### For Best Results
✅ Use **good lighting** when photographing food
✅ Show **multiple angles** (especially sealed packaging)
✅ Include **date labels** in photos (helps AI verify freshness)
✅ Note **any unusual odors** in the notes section
✅ Take photos at **room temperature** before storage

### Quality Checklist Tips
☑️ Packaging sealed properly?
  → Check for intact shrink wrap, tape, clips, labels

☑️ No contamination visible?
  → Look for mold, discoloration, unusual spots

☑️ Storage temperature maintained?
  → Use thermometer to verify for hot/cold items

☑️ Date labels visible & not expired?
  → Photo should show "Use by" or "Prepared on" date

☑️ Food appearance normal?
  → Color, texture should match item type

---

## Legal Protection

### Why This Matters
**Before**: Restaurant worried: "What if someone gets sick and blames us?"
**After**: Restaurant confident: "We have AI certification + audit trail"

### What You Get
```
✓ Timestamped proof that food was inspected
✓ AI analysis records (third-party verification)
✓ Inspector's name & credentials logged
✓ Donor information documented
✓ Digital certificate for record-keeping
✓ Audit trail showing all steps

= Legal protection for ALL parties
```

### For Different Stakeholders
```
Restaurant Donor:
  ✓ Proves food was verified before distribution
  ✓ Liability is reduced with certification
  ✓ Can donate with confidence

Volunteer/Recipient:
  ✓ Assurance that food was professionally checked
  ✓ Know who inspected and when
  ✓ Traceable chain of custody

NGO Admin:
  ✓ Historical records of all certified foods
  ✓ Safety metrics dashboard (coming soon)
  ✓ Insurance-friendly documentation

Beneficiaries:
  ✓ Peace of mind that food is safe
  ✓ Reduced foodborne illness risk
  ✓ Professional handling standards
```

---

##Common Questions

**Q: What if the AI gives a low score?**
A: It means there were visual concerns. Either reject the food or have a human expert double-check in person. Better safe than sorry!

**Q: Can I appeal a low score?**
A: Yes! Contact the inspector, have them re-inspect with better photos, or get a second opinion from another inspector.

**Q: What if Groq AI isn't available?**
A: The system falls back to demo mode using established heuristics. Still produces valid certification, just without real-time AI analysis.

**Q: How long does inspection take?**
A: About 5-10 seconds per batch of images. Most of it is upload time.

**Q: Can I edit the certificate after download?**
A: You shouldn't! It's meant to be immutable proof. If you need corrections, run a new inspection.

**Q: What happens if my images are blurry?**
A: AI will still analyze, but score might be lower due to uncertain detection. Take fresh photos if possible.

**Q: Is there a limit on how many images I can upload?**
A: No technical limit, but 2-3 images per batch is typical. More images = longer analysis.

---

## Keyboard Shortcuts

```
Upload Images:      Click in box OR drag-drop
Submit Inspection:  Click "Analyze" button OR Enter key (in last field)
Download Cert:      Click after results appear
Start Over:         Click "← Start New Inspection" OR refresh page
```

---

## Troubleshooting

**Problem**: Image upload not working
**Solution**: 
- Check file is < 5MB
- Try JPG format (PNG sometimes has issues)
- Refresh page and try again

**Problem**: Form validation keeps failing
**Solution**:
- Make sure ALL fields are filled in
- Food category and storage conditions are REQUIRED
- Check for typos in inspector/donor names

**Problem**: Inspection never completes
**Solution**:
- Check your internet connection
- Make sure backend is running (port 5000)
- Check browser console for errors (F12)
- Try refreshing if stuck > 30 seconds

**Problem**: Downloaded certificate looks blank
**Solution**:
- Open file in web browser (not text editor)
- Check your downloads folder
- Try Chrome/Firefox if having browser issues

---

## Next Steps

After earning your first certification:

1. **Share with Stakeholders**
   - Email certificate to NGO admin
   - Keep original for records
   - Reference ID if questions arise

2. **Track Your Certifications**
   - Watch the global counter update
   - Food now marked as "certified safe"
   - Available for matching to NGOs

3. **Get Recognized**
   - Inspectors with 50+ certifications earn "Food Safety Expert" badge
   - Top inspectors featured on dashboard
   - Bonus volunteer points per certification

4. **Provide Feedback**
   - Found a false positive? Report it
   - Better photo tips for future inspectors
   - Help improve AI accuracy over time

---

## Contact & Support

**Questions about Safety Guard?**
- Check the audit log in results (shows what happened step-by-step)
- Review browser console errors (F12 → Console)
- Message the FoodBridge admin team

**Found a bug?**
- Screenshot the issue
- Note date/time of inspection
- Include your inspector name
- Report via admin dashboard

---

**🛡️ Keep food safe. Protect the chain. Save lives. 🍱**

*Next: Your certification could be the reason 100 more meals reach a hungry child.*

