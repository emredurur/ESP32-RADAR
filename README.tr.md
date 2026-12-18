# ESP32-S3 Ultrasonic Radar System

[English](README.md) · **Türkçe** | [Kurulum](#kurulum) · [Sistem mimarisi](#sistem-mimarisi) · [Neler öğrendim](#neler-öğrendim)

ESP32-S3, bir SG90 servo motorla HC-SR04 ultrasonik sensörü birer derece döndürür. Tarayıcıdaki radar ekranı, her ölçümü açısına ve mesafesine göre çizer. Tarama sınırlarını ve uyarı mesafesini aynı ekrandan değiştirebilirsin.

**[Canlı simülasyonu aç](https://emredurur.github.io/ESP32-RADAR/)** · [Cihaz demosunu izle](docs/demo/radar-demo.gif) · [Sürümler](https://github.com/emredurur/ESP32-RADAR/releases)

Simülasyonda **Başlat** düğmesine bas. Çizgi 60° civarına geldiğinde 40 cm uzakta bir engel göreceksin. Uyarı mesafesini 40 cm'nin altına indirip izin renginin nasıl değiştiğini izle.

![Tarama çizgisi ilerlerken engellerin belirmesi ve izlerin sönmesi](docs/demo/radar-demo.gif)

Bu projeyi yazılım geliştirme becerilerimi ilerletmek ve yazdığım kodun fiziksel bir sistemi nasıl yönettiğini öğrenmek için geliştirdim. Sensör ölçümünden tarayıcıdaki çizime kadar her aşamayı ayrı bir modül olarak tasarladım.

## Özellikler

- **Tarama kontrolü** — Telefonda veya bilgisayarda taramayı başlatıp durdurabilir, açı sınırlarını ve uyarı mesafesini ayarlayabilirsin.
- **Engel gösterimi** — Kesikli mavi yay uyarı mesafesini gösterir. Eşiğe eşit veya daha yakın ölçümler kırmızı, daha uzak ölçümler turuncu çizilir. Her iz son algılamadan sonra iki saniyede solar.
- **Uyarı paneli** — Ekranda açı, mesafe ve yön bilgileri yer alır. Panel son iki saniyedeki yakın engellere öncelik verir. Bağlantı kesilirse arayüz verinin güncel olmadığını bildirir ve tekrar veri almayı dener.

<details>
<summary>Uyarı eşiği değişince ekranda ne oluyor?</summary>

İki görüntüde de engel yaklaşık 92 cm uzakta. Eşiği 124 cm'den 24 cm'ye indirdiğimde aynı bölgedeki ölçümler turuncuya dönüyor.

| 124 cm eşik · Yakın engel | 24 cm eşik · Uzak engel |
| --- | --- |
| ![Kırmızı engel izleri](docs/images/alert-near.png) | ![Turuncu engel izleri](docs/images/alert-far.png) |

[Kaydırıcıyı çalışırken izle](docs/demo/alert-threshold.gif) · [Arayüzü tam boyutta aç](docs/images/radar-interface.png)

</details>

## Kurulum

Arayüzü görmek için **A** bölümünü, sensörle ölçüm yapmak için **B** bölümünü izle. İki yol birbirinden bağımsızdır.

### Projeyi indir

[Proje sayfasında](https://github.com/emredurur/ESP32-RADAR) **Code → Download ZIP** seçeneğini kullanıp arşivi çıkar. Git kullanıyorsan terminalde şu komutları çalıştır.

```bash
git clone https://github.com/emredurur/ESP32-RADAR.git
cd ESP32-RADAR
```

Aşağıdaki komutları `platformio.ini` dosyasının bulunduğu klasörde çalıştır. ZIP ile indirdiysen klasörün adı `ESP32-RADAR-main` olabilir. Bu klasörü VS Code'da açtıktan sonra **Terminal → New Terminal** ile bir terminal açabilirsin.

### A. Bilgisayarda dene

1. [Node.js](https://nodejs.org/) LTS sürümünü kur. Yeni bir terminalde `node --version` komutuyla kurulumu kontrol et.
2. Proje klasöründe test sunucusunu başlat. Sunucu Node.js'in yerleşik modüllerini kullandığı için `npm install` adımını atlayabilirsin.

   ```bash
   node tools/mock-device.cjs
   ```

3. Terminali açık bırak. Aşağıdaki iki adresten birini tarayıcıda aç.

   - **[Simülasyon](http://127.0.0.1:3000/?mode=sim)** — Ölçümleri tarayıcıdaki `simulation.js` üretir. **Başlat** düğmesine bas. Tarama çizgisi ilerlerken 60° civarında 40 cm'lik bir engel görmelisin. **60° engelini kaldır** düğmesine basıp izin söndüğünü kontrol et.
   - **[Test sunucusu](http://127.0.0.1:3000/)** — Arayüzde **Mod: Cihaz** görünür. Bu adreste HTTP isteklerini bilgisayardaki `mock-device.cjs` yanıtlar. **Başlat** ve **Durdur** düğmelerini dene. [Durum yanıtını](http://127.0.0.1:3000/api/state) ayrı bir sekmede açıp yenileyerek `running` ve `samples` alanlarını kontrol edebilirsin.

4. Testi bitirmek için terminalde **Ctrl+C** tuşlarına bas.

### B. ESP32-S3 ile gerçek ölçüm yap

<details>
<summary>Parçalar, PlatformIO kurulumu, kablo bağlantıları ve ilk tarama</summary>

#### 1. Donanımı hazırla

- 1 adet ESP32-S3 N16R8 geliştirme kartı (16 MB Flash, 8 MB PSRAM)
- 1 adet HC-SR04 ultrasonik sensör ve 1 adet SG90 konum kontrollü servo
- Sensör tutucusu, servo kolu ve sabitleme vidaları
- 5 adet 1 kΩ ¼ W direnç ve 1 adet 470 µF 16 V elektrolitik kondansatör
- Breadboard, bağlantı kabloları ve veri aktarabilen USB kablosu
- Servo için yeterli akım sağlayan regüle 5 V besleme

İlk yükleme için kartın USB-UART girişini kullan. Sensör ve servo bağlantılarını yüklemeden sonra, güç kesikken yapabilirsin.

#### 2. Geliştirme ortamını kur

1. [VS Code](https://code.visualstudio.com/) ve [PlatformIO IDE](https://docs.platformio.org/en/latest/integration/ide/vscode.html) eklentisini kur.
2. VS Code'da **File → Open Folder** ile proje kökünü aç. PlatformIO'nun ilk kurulumunu tamamlamasını bekle.
3. Sol menüden **PlatformIO → Quick Access → Miscellaneous → PlatformIO Core CLI** terminalini aç. `pio --version` ile komutun çalıştığını kontrol et.

[`platformio.ini`](platformio.ini) içinde `radar_esp32s3` ortamı hazırdır. `esp32-s3-devkitc-1` derleme profilidir. N16R8 bellek ayarları ayrıca tanımlanmıştır. PlatformIO, ArduinoJson bağımlılığını ilk derlemede indirir.

Derleme Espressif 32 9.0.0, Arduino-ESP32 4.0.0 ve ArduinoJson 7.4.3 ile doğrulandı.

#### 3. USB portunu ve Wi-Fi ağını ayarla

PlatformIO [yükleme portunu otomatik algılamayı dener](https://docs.platformio.org/en/latest/projectconf/sections/env/options/upload/upload_port.html). Yalnızca bir kart bağlıysa ve doğru port seçiliyorsa Wi-Fi ayarına geçebilirsin. Portu elle seçmek için kartı takmadan önce ve USB-UART üzerinden bağladıktan sonra [port listesini](https://docs.platformio.org/en/latest/core/userguide/device/cmd_list.html) al.

```bash
pio device list
```

Yeni görünen portu bul. Örneğin Windows'ta kartın `COM5` olarak görünüyorsa `platformio.ini` dosyasındaki `[env:radar_esp32s3]` bölümüne şu satırları ekle.

```ini
upload_port = COM5
monitor_port = COM5
```

macOS'ta port adı `/dev/cu.usbmodem…`, Linux'ta `/dev/ttyACM0` veya `/dev/ttyUSB0` biçiminde olabilir. Bağladığında görünen tam adı iki satıra da yaz.

[`firmware/src/main.cpp`](firmware/src/main.cpp) dosyasındaki `wifiName` kartın oluşturduğu ağın adını belirler. Varsayılan ağ adı **Radar-ESP32**. `wifiPassword` değeri herkese açık bir demo parolasıdır. Kendi cihazında kullanmadan önce [en az 8 karakterlik](https://docs.espressif.com/projects/arduino-esp32/en/latest/api/wifi.html) ayrı bir parola belirle ve bu parolayı Git'e kaydetme.

#### 4. Kart yazılımını ve web arayüzünü yükle

İlk derlemeyi ve yüklemeleri bilgisayarın internete bağlıyken yap. Seri monitör açıksa kapat. Komutları sırayla çalıştır ve her komuttan sonra `SUCCESS` çıktısını bekle.

```bash
pio run -e radar_esp32s3
pio run -e radar_esp32s3 -t upload
pio run -e radar_esp32s3 -t uploadfs
```

İlk komut C++ kodunu derler. `upload` programı karta yazar. [`uploadfs`](https://docs.platformio.org/en/latest/platforms/espressif32.html) ise `web/` klasöründeki HTML, CSS ve JavaScript dosyalarını kartın LittleFS bölümüne yükler. İlk kurulumda iki yüklemeyi de tamamla. Daha sonra yalnızca web dosyalarını değiştirdiğinde `uploadfs` yeterlidir.

#### 5. Sensörü ve servoyu bağla

**USB ve diğer güç kaynaklarını ayır.** Kart üzerindeki GPIO etiketlerini esas al. Şemadaki A20 gibi işaretler prototipin breadboard deliklerini gösterir.

> **Servo beslemesi**
>
> Şema, prototipte kullanılan ortak 5 V hattını gösterir. Bu kartın USB üzerinden 5 V pinine sağlayabildiği azami akım doğrulanmadı. Servo için ayrı bir regüle 5 V kaynak kullanmanı öneririm. Bu durumda servonun kırmızı kablosunu ve kondansatörün pozitif ucunu yalnızca bu kaynağın artısına bağla. Kartın 5 V hattını harici kaynağın artısıyla birleştirme. [GND bağlantılarını ortak tut](https://learn.adafruit.com/using-servos-with-circuitpython/hardware). [Kondansatör](https://learn.adafruit.com/adafruit-arduino-lesson-14-servo-motors/if-the-servo-misbehaves) kısa gerilim düşüşlerini azaltabilir.

![ESP32-S3, SG90 ve HC-SR04 bağlantıları](docs/images/circuit-schematic.svg)

- **HC-SR04** — VCC ucunu 5 V'a, GND ucunu ortak toprağa, TRIG ucunu GPIO21'e bağla.
- **ECHO gerilim bölücüsü** — Beş adet 1 kΩ direnci seri bağla. Zincirin bir ucu ECHO'ya, diğer ucu GND'ye gider. GPIO47'yi ECHO tarafından sayınca ikinci ve üçüncü direncin arasına bağla. 5 V'luk girişte bu noktada yaklaşık 3 V oluşur. [ECHO çıkışını](https://learn.adafruit.com/ultrasonic-sonar-distance-sensors/pinouts) doğrudan GPIO47'ye bağlama.
- **SG90** — Turuncu sinyal kablosunu GPIO14'e, kırmızıyı servo beslemesinin +5 V ucuna, kahverengiyi ortak GND'ye bağla.
- **Kondansatör** — Servo beslemesine paralel bağla. Pozitif bacak servo +5 V hattına, eksi şeritli bacak GND'ye gider.

Sensörü tutucuya, tutucuyu servo koluna sabitle. Servo hareket ederken kabloların gerilmeyeceğini ve tutucunun çevredeki parçalara çarpmayacağını kontrol et.

#### 6. İlk taramayı yap

1. Sisteme güç ver. Bilgisayarı veya telefonu kartın oluşturduğu **Radar-ESP32** ağına bağla. Ağ adını değiştirdiysen kendi belirlediğin adı kullan.
2. Tarayıcıda [http://192.168.4.1](http://192.168.4.1) adresini aç. **Mod: Cihaz** ve **Veri Durumu: Güncel** yazılarını kontrol et.
3. Sensörün yaklaşık 40 cm önüne düz bir kutu koy. **Başlat** düğmesine bas. İlk açılışta servo 75° ile 105° arasında tarar. 50 cm uyarı eşiğiyle kutu algılandığında kırmızı iz ve **Yakın engel** uyarısı görünür.
4. Tarama çizgisi kutudan uzaklaştığında iz yaklaşık iki saniyede solar. **Durdur** düğmesine bastığında hareket durur ve izler temizlenir.
5. Ayarları değiştirmek için **Durdur** düğmesine bas, değerleri seç, ardından **Uygula** ve **Başlat** düğmelerine bas. Alt ve üst açıları 30°–150° arasında, aralarında en az 10° fark olacak şekilde seç. Uyarı mesafesini 5–150 cm arasında ayarla. Tarama sırasında kaydırıcı yalnızca tarayıcıda önizleme yapar. Kart yeniden başladığında varsayılan ayarlar geri gelir.

</details>

<details>
<summary>Kurulumda sorun mu çıktı?</summary>

- **`pio` komutu bulunamıyor.** VS Code içinde PlatformIO Core CLI terminalini aç.
- **Kart listede görünmüyor.** USB-UART girişini ve kablonun veri taşıdığını kontrol et. Portu yeniden belirle.
- **`ledcAttach` tanınmıyor.** Derleme günlüğündeki Arduino-ESP32 sürümünü kontrol et. Projedeki servo sürücüsü [Arduino-ESP32 3.0 ile gelen LEDC API'sini](https://docs.espressif.com/projects/arduino-esp32/en/latest/migration_guides/2.x_to_3.0.html) kullanır.
- **Wi-Fi ağı var ama sayfa açılmıyor.** Doğru ağa bağlıyken [durum adresini](http://192.168.4.1/api/state) aç. JSON alıp ana sayfada dosya sistemi hatası görüyorsan `uploadfs` adımını tekrarla ve kartı yeniden başlat.
- **IP adresini kontrol etmek istiyorsan** USB-UART bağlıyken `pio device monitor -b 115200` çalıştır ve kartın RESET düğmesine bas. Açılışta yazdırılan IP adresini kullan. Monitörü **Ctrl+C** ile kapat.
- **Servo hareketinde kart yeniden başlıyor.** Gücü kes. Servo beslemesinin kapasitesini, ortak GND'yi ve kondansatörün yönünü kontrol et.

</details>

## Sistem mimarisi

![ESP32-S3, servo, sensör ve tarayıcı arasındaki veri akışı](docs/images/system-architecture.svg)

1. [Tarama modülü](firmware/src/scanner.cpp), [servoya](firmware/src/servo_control.cpp) birer derecelik adımlarla hedef açı gönderir. [Sensör modülü](firmware/src/distance_sensor.cpp) sesin gidiş dönüş süresinden mesafeyi hesaplar.
2. [ESP32 üzerindeki HTTP sunucusu](firmware/src/main.cpp) arayüz dosyalarını LittleFS'ten, ölçümleri JSON olarak sunar. [Tarayıcı](web/app.js) her durum isteği tamamlandıktan 200 ms sonra yenisini başlatır ve ölçümleri Canvas üzerinde çizer.
3. [`transport.js`](web/transport.js) aynı arayüzü ESP32'ye, [Node.js test sunucusuna](tools/mock-device.cjs) veya [tarayıcı simülasyonuna](web/simulation.js) bağlar. Böylece kart olmadan da çizimi ve komutları ayrı ayrı sınayabilirim.

### HTTP API

POST isteklerinde `Content-Type: application/json` kullanılır. Başarılı komutlar sistemin güncel durumunu döndürür.

| İstek | İşlev veya JSON gövdesi |
| --- | --- |
| `GET /api/state` | Tarama durumu, açı, mesafe, ayarlar ve ölçümler |
| `POST /api/scan` | `{"running":true}` ile başlat, `{"running":false}` ile durdur |
| `POST /api/settings` | Tarama durmuşken `{"minAngle":75,"maxAngle":105,"alertCm":50}` |

`samples` dizisi ölçüm yapılan her açının son kaydını tutar. En yeni kaydı bulmak için en büyük `seq` değerine bak. Servo yeni açıya geçince üst düzeydeki `distanceCm` alanı `null` olur. Bir **ölçüm kaydında** `distanceCm` değerinin `null` olması ise yankı alınamadığı veya ölçümün 5–150 cm aralığı dışında kaldığı anlamına gelir.

## Karşılaştığım problemler ve çözümleri

| Problem | Nasıl çözdüm? |
| --- | --- |
| Servo hareket ederken web komutlarına yanıt vermek | Adımları `millis()` ile zamanladım. Servo konumuna ulaşırken ana döngü HTTP isteklerini işlemeye devam ediyor. Yankı bekleme süresini 15 ms ile sınırladım. |
| Tarama çizgisinin açılar arasında atlaması | `requestAnimationFrame` ile çizgiyi ekrandaki konumundan yeni açıya kademeli olarak taşıdım. |
| Eski engellerin her yanıtta yeniden belirmesi | `seq` ile yeni ölçümleri ayırt edip tarayıcıda alınma zamanını kaydettim. Böylece aynı kaydın tekrar gelmesi izin ömrünü uzatmıyor. |
| Bağlantı kesilince son görüntünün canlı sanılması | Veri durumunu ekranda gösterdim ve başarısız isteklerden sonra sorgulamayı sürdürdüm. |
| Simülasyon ve cihaz kodunun iç içe geçmesi | İki mod için de aynı durum okuma, tarama ve ayar işlevlerini sunan `transport.js` dosyasını oluşturdum. |
| Proje büyüdükçe hatanın kaynağını bulmak | Sensör, servo, tarama, HTTP ve görselleştirme kodunu ayırdım. Her parçayı kendi giriş ve çıkışlarıyla test edebildim. |

## Neler öğrendim

Başlarken ESP32 veya Arduino kullanmamıştım. C++'a bu projeyle başladım, JavaScript'te de yolun başındaydım. Devre bilgim büyük ölçüde fizik derslerinden hatırladıklarıma dayanıyordu.

En çok ESP32 yazılımında zorlandım. C++ kodunu anlamaya çalışırken bir yandan da servonun ne zaman hareket edeceğine ve sensörün ne zaman ölçüm alacağına karar vermem gerekiyordu. Bir ölçümü seri monitörden JSON yanıtına, oradan JavaScript ile çizdiğim radar ekranına kadar takip etmek, donanımla web arayüzünün nasıl haberleştiğini anlamamı sağladı.

Arayüzü yenilerken çalışan demoyu ana dalda korudum. Değişiklikleri ayrı bir Git dalında geliştirip kart üzerinde test ettikten sonra `main` ile birleştirdim. Bu süreçte hem küçük, takip edilebilir commit'ler atmayı hem de kodu sorumluluklarına göre modüllere ayırmayı öğrendim.
