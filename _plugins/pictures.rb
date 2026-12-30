# Turns the pictures written in Markdown, ![alt](/assets/img/x.png "caption"), into figures with the WebP copies made by
# jekyll-imagemagick. Pictures on consecutive lines go side by side.
require "cgi"

module Pictures
  PARAGRAPH = %r{<p>((?:\s*<img [^>]*>\s*(?:<br\s*/?>)?)+)</p>}
  IMAGE = /<img ([^>]*?)\s*\/?>/

  module_function

  def picture(site, src, attributes)
    config = site.config["imagemagick"]
    ext = File.extname(src)
    image = %(<img src="#{src}" loading="lazy" #{attributes}>)
    return image unless src.start_with?("/assets/img/") && config["input_formats"].include?(ext.downcase)

    srcset = config["widths"].map { |w| "#{src.delete_suffix(ext)}-#{w}.webp #{w}w" }.join(", ")
    %(<picture><source type="image/webp" srcset="#{srcset}" sizes="(min-width: 800px) 680px, 95vw">#{image}</picture>)
  end

  def convert(site, html)
    html.gsub(PARAGRAPH) do
      images = Regexp.last_match(1).scan(IMAGE).map { |(a)| a.scan(/([\w-]+)="([^"]*)"/).to_h }
      caption = images.filter_map { |a| a.delete("title") }.last
      pictures = images.map { |a| picture(site, a.delete("src"), a.map { |k, v| %(#{k}="#{v}") }.join(" ")) }
      %(<figure><div class="pictures">#{pictures.join}</div>#{"<figcaption>#{caption}</figcaption>" if caption}</figure>)
    end
  end
end

Jekyll::Hooks.register([:pages, :documents], :post_convert) do |doc|
  doc.content = Pictures.convert(doc.site, doc.content) if doc.content.is_a?(String)
end

# {{ "/assets/img/x.jpg" | picture: "alt text" }}, for templates.
module PictureFilter
  def picture(src, alt = "")
    Pictures.picture(@context.registers[:site], src, %(alt="#{CGI.escapeHTML(alt)}"))
  end
end
Liquid::Template.register_filter(PictureFilter)
