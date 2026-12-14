import { Component, Input, OnInit, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { ApiService } from '../../core/services/api.service';
import { I18nService } from '../../core/i18n/i18n.service';

// NOTE: Starter legal text. Have a lawyer review before public launch (docs/05-trust-safety-legal.md).
@Component({
  selector: 'app-legal',
  standalone: true,
  imports: [RouterLink],
  template: `
    <div class="container kg-page" style="max-width: 820px">
      <nav class="d-flex flex-wrap gap-3 mb-3 kg-small">
        <a routerLink="/legal/safety">Safety tips</a><a routerLink="/legal/prohibited">Prohibited goods</a>
        <a routerLink="/legal/terms">Terms</a><a routerLink="/legal/privacy">Privacy</a>
      </nav>
      <article class="kg-card kg-card-pad kg-legal">
        @switch (page) {
          @case ('safety') {
            <h1 class="kg-page-title">Safety tips · सुरक्षा सुझाव</h1>
            <ul>
              <li><b>Never pay the full amount in advance.</b> Pay a small token only after you see the vehicle; pay the rest on delivery. · पूरी रकम पहले कभी न दें।</li>
              <li>Match the vehicle number with the trip page and the RC before loading. · लोडिंग से पहले गाड़ी नंबर मिलाएँ।</li>
              <li>Prefer drivers with a <b>Verified</b> badge and good ratings. · सत्यापित और अच्छी रेटिंग वाले ड्राइवर चुनें।</li>
              <li>Agree the price, loading/unloading and timing clearly on call or WhatsApp. Keep a screenshot.</li>
              <li><b>Never travel as a passenger in a goods vehicle</b> (truck, tempo, pickup). Book a seat only in a car listed as a Taxi or Carpool. · मालवाहक गाड़ी में सवारी न करें।</li>
            </ul>
            <h2>Travelling as a passenger · सवारी के लिए</h2>
            <ul>
              <li>Passenger trips are shown only for vehicles whose RC we have <b>verified</b>. Match the number plate and the driver name before you get in. · गाड़ी का नंबर और ड्राइवर का नाम मिलाएँ।</li>
              <li><b>Taxi</b> means a commercial vehicle (yellow/black plate) with a permit. <b>Carpool</b> means a private car whose owner only shares fuel and toll costs; the price per seat is capped by KhaliGaadi.</li>
              <li>Share your trip link and the vehicle number with family. Prefer daytime travel and drivers with ratings. · ट्रिप लिंक परिवार से शेयर करें।</li>
              <li>Pay after the ride or at pickup, never the full fare to an unknown account in advance. Sit in the back seat if you travel alone.</li>
              <li>In an emergency call <b>112</b>. Then report the trip on KhaliGaadi.</li>
              <li>Commercial goods above the legal value limit need an <b>e-way bill</b>. The shipper and transporter are responsible for compliance.</li>
              <li>See something wrong? Use <b>Report</b> on the trip or profile. We review every report.</li>
            </ul>
          }
          @case ('prohibited') {
            <h1 class="kg-page-title">Prohibited goods · प्रतिबंधित सामान</h1>
            <p>You must not post, request or carry the following through KhaliGaadi:</p>
            <ul>
              <li>Passengers (people) in goods vehicles</li>
              <li>Explosives, firearms, ammunition, fireworks</li>
              <li>Narcotics, drugs and psychotropic substances</li>
              <li>Alcohol where transport is restricted without permits</li>
              <li>Hazardous chemicals, gas cylinders or flammable liquids without valid licences</li>
              <li>Live animals without the required permits and welfare arrangements</li>
              <li>Stolen goods, counterfeit goods, or goods without required documents (e.g. e-way bill)</li>
              <li>Cash, jewellery or valuables beyond what the parties have explicitly agreed and documented</li>
            </ul>
            <p>Accounts that break these rules will be blocked and may be reported to authorities.</p>
          }
          @case ('terms') {
            <h1 class="kg-page-title">Terms of use</h1>
            <p class="kg-muted kg-small">Last updated: {{ updated }}</p>
            <h2>1. What KhaliGaadi is</h2>
            <p>KhaliGaadi is an online discovery platform (an intermediary) that lets vehicle owners and drivers list return trips (“down trips”) with spare capacity for goods or seats for passengers, and lets customers find and contact them. KhaliGaadi does not transport goods or people, take bookings or handle payments, and is not a party to any agreement between users. The only price rule we set is the cost-sharing cap for private cars (section 3).</p>
            <h2>2. Accounts</h2>
            <p>You log in with a one-time code sent to your email. You must provide accurate information, including your real name and mobile number, and keep your email account secure. You must be at least 18 years old.</p>
            <h2>3. Your responsibilities</h2>
            <ul>
              <li>Post only genuine trips for vehicles you own or are authorised to operate, with valid registration, permits, insurance and licences.</li>
              <li>Goods vehicles carry goods only: no passengers in goods vehicles. Follow the <a routerLink="/legal/prohibited">prohibited goods</a> list and all applicable laws, including GST/e-way bill rules.</li>
              <li>Taxis (commercial passenger vehicles) must hold a valid permit, fitness certificate, commercial insurance and a driver with a valid licence for the route.</li>
              <li>Private cars may only <b>share running costs</b> (fuel, tolls) with people travelling the same way. They may not be hired as a taxi or run for profit, and the price per seat may not exceed the cap shown when posting. Only list seats you really have, and follow all motor vehicle and state rules.</li>
              <li>Agree price, loading, delivery, liability and payment directly with the other party.</li>
              <li>Do not spam, harass, scrape data, or misuse other users’ phone numbers.</li>
            </ul>
            <h2>4. Moderation</h2>
            <p>We may hide content, limit features or block accounts that break these terms or that we reasonably believe are fraudulent or unsafe.</p>
            <h2>5. Liability</h2>
            <p>The service is provided “as is”. To the extent permitted by law, KhaliGaadi is not liable for loss, damage, delay or disputes arising from transactions between users.</p>
            <h2>6. Grievances</h2>
            <p>Grievance contact: @if (support()) { <a [href]="'mailto:' + support()">{{ support() }}</a> } @else { see the app’s contact page }. We acknowledge complaints within 24 hours and aim to resolve them within 15 days.</p>
          }
          @case ('privacy') {
            <h1 class="kg-page-title">Privacy policy</h1>
            <p class="kg-muted kg-small">Last updated: {{ updated }}</p>
            <h2>What we collect</h2>
            <ul>
              <li>Email address (to log in), name, mobile number, language and optional home city.</li>
              <li>Vehicle details and, if you choose to verify, a copy of the Registration Certificate (RC).</li>
              <li>Trips you post, searches, enquiries (who contacted whom about which trip), ratings and reports.</li>
            </ul>
            <h2>How we use it</h2>
            <p>To run the marketplace: show trips, connect customers and drivers, send login codes and notifications by email, prevent fraud, and improve the service. We do not sell your personal data.</p>
            <h2>Who can see your phone number</h2>
            <p>Your phone number is never shown publicly. It is shared only with a logged-in user who taps “Show phone number” on your trip, or with a driver you contacted. Every such reveal is logged.</p>
            <h2>Documents</h2>
            <p>RC documents are stored privately and are visible only to you and our verification team.</p>
            <h2>Your rights (DPDP Act, 2023)</h2>
            <p>You can access and correct your data in your profile, withdraw consent, and request deletion of your account by contacting us. We retain data only as long as needed for the purposes above or as required by law.</p>
            <h2>Contact</h2>
            <p>@if (support()) { <a [href]="'mailto:' + support()">{{ support() }}</a> } @else { See the app’s contact details. }</p>
          }
          @default {
            <h1 class="kg-page-title">Not found</h1>
            <a routerLink="/">Home</a>
          }
        }
      </article>
    </div>
  `,
})
export class LegalComponent implements OnInit {
  @Input() page = 'terms';
  private readonly api = inject(ApiService);
  readonly i18n = inject(I18nService);
  readonly support = signal<string | null>(null);
  readonly updated = '14 Dec 2026';

  ngOnInit(): void {
    this.api.meta().subscribe({ next: (m) => this.support.set(m.supportEmail), error: () => undefined });
  }
}
