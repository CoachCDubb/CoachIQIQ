import UIKit

// Render text and numbers only. A report never receives a roster image,
// account identifiers, school binding, or executable markup.
struct CourtReport: Decodable {
    struct Section: Decodable {
        let title: String
        let head: [String]
        let rows: [[String]]
    }
    let subtitle: String
    let names: [String]
    let scores: [Int]
    let sections: [Section]

    @MainActor func pdf() throws -> Data {
        guard names.count == 2, scores.count == 2, sections.count <= 32,
              sections.allSatisfy({ section in
                  (1...12).contains(section.head.count) &&
                  section.rows.allSatisfy { $0.count == section.head.count }
              }) else { throw CocoaError(.fileReadCorruptFile) }
        let navy = UIColor(red:0.04, green:0.13, blue:0.21, alpha:1)
        let mint = UIColor(red:0.26, green:0.94, blue:0.81, alpha:1)
        let mist = UIColor(red:0.92, green:0.95, blue:0.98, alpha:1)
        return UIGraphicsPDFRenderer(bounds: CGRect(x:0,y:0,width:612,height:792)).pdfData { context in
            var y: CGFloat = 0
            var page = 0
            func text(_ value:String, _ x:CGFloat, _ top:CGFloat, _ width:CGFloat, _ size:CGFloat,
                      _ color:UIColor, _ bold:Bool = false, _ centered:Bool = false, _ height:CGFloat = 24) {
                let style = NSMutableParagraphStyle()
                style.alignment = centered ? .center : .left
                style.lineBreakMode = .byTruncatingTail
                let font = UIFont.systemFont(ofSize:size,weight:bold ? .bold : .regular)
                (value as NSString).draw(in:CGRect(x:x,y:top,width:width,height:height),
                    withAttributes:[.font:font,.foregroundColor:color,.paragraphStyle:style])
            }
            func start() {
                context.beginPage()
                page += 1
                navy.setFill()
                UIRectFill(CGRect(x:30,y:28,width:552,height:88))
                text("COACHSENSE   /   BASKETBALL     •     "+subtitle,44,40,520,10,mint,true)
                for i in 0...1 {
                    let x: CGFloat = i == 0 ? 44 : 319
                    text(names[i],x,68,186,15,.white,true,false,38)
                    text(String(scores[i]),x+189,60,66,25,.white,true,true,36)
                }
                text("Confirmed plays   /   Team totals include unassigned stats",32,753,470,9,navy)
                text(String(page),546,752,33,10,navy,true,true)
                y = 133
            }
            start()
            for section in sections {
                let count = section.head.count
                let first: CGFloat = count == 1 ? 552 : (count > 6 ? 151 : 218)
                let other = (552-first)/CGFloat(max(1,count-1))
                func row(_ values:[String], _ heading:Bool, _ tint:Bool) {
                    let h: CGFloat = heading ? 30 : (count == 1 ? 44 : 32)
                    if tint {
                        mist.setFill()
                        UIRectFill(CGRect(x:30,y:y,width:552,height:h))
                    }
                    for (i,value) in values.enumerated() {
                        let x: CGFloat = i == 0 ? 36 : 30+first+CGFloat(i-1)*other
                        text(value,x,y+5,i == 0 ? first-10 : other,heading ? 9 : 10,navy,heading,i != 0,h-5)
                    }
                    y += h
                }
                func title() {
                    text(section.title,32,y,546,14,navy,true)
                    y += 24
                    row(section.head,true,true)
                }
                if y+100 > 739 { start() }
                title()
                for (index,values) in section.rows.enumerated() {
                    if y+44 > 739 { start(); title() }
                    row(values,false,index % 2 == 1)
                }
                y += 17
            }
        }
    }
}
