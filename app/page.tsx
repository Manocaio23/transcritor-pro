import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { UploadForm } from '@/components/upload-form';
import { YoutubeForm } from '@/components/youtube-form';
import { FileVideo, Link2 } from 'lucide-react';

export default function Home() {
  return (
    <main className="min-h-screen bg-gray-50">
      <div className="max-w-3xl mx-auto px-4 py-12">
        <div className="text-center mb-10">
          <h1 className="text-4xl font-bold text-gray-900 mb-3">Transcritor Pro</h1>
          <p className="text-lg text-gray-600">
            Transcreva vídeos e links do YouTube em texto organizado
          </p>
        </div>

        <div className="bg-white rounded-2xl shadow-sm border border-gray-200 p-6">
          <Tabs defaultValue="upload">
            <TabsList className="grid w-full grid-cols-2 mb-6">
              <TabsTrigger value="upload" className="flex items-center gap-2">
                <FileVideo className="h-4 w-4" />
                Upload de Vídeo
              </TabsTrigger>
              <TabsTrigger value="youtube" className="flex items-center gap-2">
                <Link2 className="h-4 w-4" />
                Link do YouTube
              </TabsTrigger>
            </TabsList>

            <TabsContent value="upload">
              <UploadForm />
            </TabsContent>

            <TabsContent value="youtube">
              <YoutubeForm />
            </TabsContent>
          </Tabs>
        </div>

        <p className="text-center text-sm text-gray-400 mt-6">
          Arquivos temporários são deletados automaticamente após o processamento.
        </p>
      </div>
    </main>
  );
}
